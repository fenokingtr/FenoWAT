const fs = require('fs');
const fsp = require('fs/promises');
const path = require('path');
const os = require('os');
const { resolveSafePath, validateFilename } = require('../security/validators');

const IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg', '.bmp', '.ico']);
const TEXT_EXTS = new Set([
  '.txt', '.md', '.json', '.js', '.jsx', '.ts', '.tsx', '.css', '.scss', '.html', '.htm',
  '.xml', '.yml', '.yaml', '.toml', '.ini', '.conf', '.cfg', '.env', '.sh', '.bash', '.zsh',
  '.ps1', '.bat', '.cmd', '.py', '.rb', '.go', '.rs', '.java', '.c', '.cpp', '.h', '.hpp',
  '.cs', '.php', '.sql', '.log', '.csv', '.gitignore', '.dockerfile',
]);

const MAX_TEXT_PREVIEW_BYTES = 1024 * 1024; // 1 MB
const MAX_IMAGE_PREVIEW_BYTES = 5 * 1024 * 1024; // 5 MB

function formatMode(mode) {
  if (!mode) return '';
  const octal = (mode & 0o777).toString(8).padStart(3, '0');
  return octal;
}

function getBreadcrumbs(resolvedPath, fileRoot) {
  const base = fileRoot ? path.resolve(fileRoot) : path.parse(resolvedPath).root;
  const crumbs = [];

  if (fileRoot) {
    const rel = path.relative(base, resolvedPath);
    crumbs.push({ name: path.basename(base) || base, path: base });
    if (rel) {
      let acc = base;
      for (const seg of rel.split(path.sep).filter(Boolean)) {
        acc = path.join(acc, seg);
        crumbs.push({ name: seg, path: acc });
      }
    }
  } else {
    const parsed = path.parse(resolvedPath);
    crumbs.push({ name: parsed.root, path: parsed.root });
    const rest = resolvedPath.slice(parsed.root.length);
    let acc = parsed.root;
    for (const seg of rest.split(path.sep).filter(Boolean)) {
      acc = path.join(acc, seg);
      crumbs.push({ name: seg, path: acc });
    }
  }
  return crumbs;
}

async function listDirectory(inputPath, fileRoot = null) {
  const check = resolveSafePath(inputPath, fileRoot);
  if (!check.valid) throw new Error(check.error);

  const dirPath = check.resolved;
  const entries = await fsp.readdir(dirPath, { withFileTypes: true });

  const items = await Promise.all(
    entries.map(async (entry) => {
      const fullPath = path.join(dirPath, entry.name);
      let stat = null;
      try {
        stat = await fsp.stat(fullPath);
      } catch {
        // Broken symlink or permission denied
      }
      const isDirectory = entry.isDirectory() || (stat ? stat.isDirectory() : false);
      const ext = isDirectory ? '' : path.extname(entry.name).toLowerCase();

      return {
        name: entry.name,
        path: fullPath,
        isDirectory,
        isSymlink: entry.isSymbolicLink(),
        size: isDirectory ? 0 : (stat?.size || 0),
        modified: stat?.mtime ? stat.mtime.toISOString() : null,
        permissions: stat ? formatMode(stat.mode) : '',
        ext,
        previewType: isDirectory
          ? 'dir'
          : IMAGE_EXTS.has(ext)
            ? 'image'
            : (TEXT_EXTS.has(ext) || !ext)
              ? 'text'
              : 'binary',
      };
    })
  );

  items.sort((a, b) => {
    if (a.isDirectory !== b.isDirectory) return a.isDirectory ? -1 : 1;
    return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
  });

  const parentPath = path.dirname(dirPath);
  let canGoUp = parentPath !== dirPath;
  if (canGoUp && fileRoot) {
    const parentCheck = resolveSafePath(parentPath, fileRoot);
    canGoUp = parentCheck.valid;
  }

  return {
    path: dirPath,
    parent: canGoUp ? parentPath : null,
    root: fileRoot || path.parse(dirPath).root,
    home: fileRoot || os.homedir(),
    cwd: fileRoot || process.cwd(),
    isRestricted: Boolean(fileRoot),
    breadcrumbs: getBreadcrumbs(dirPath, fileRoot),
    items,
  };
}

async function previewFile(inputPath, fileRoot = null) {
  const check = resolveSafePath(inputPath, fileRoot);
  if (!check.valid) throw new Error(check.error);

  const target = check.resolved;
  const stat = await fsp.stat(target);
  if (stat.isDirectory()) throw new Error('Cannot preview a directory.');

  const ext = path.extname(target).toLowerCase();
  const name = path.basename(target);

  if (IMAGE_EXTS.has(ext)) {
    if (stat.size > MAX_IMAGE_PREVIEW_BYTES) {
      return { name, path: target, type: 'too_large', size: stat.size, maxSize: MAX_IMAGE_PREVIEW_BYTES };
    }
    const buf = await fsp.readFile(target);
    const mime = ext === '.svg' ? 'image/svg+xml' : `image/${ext.slice(1) === 'jpg' ? 'jpeg' : ext.slice(1)}`;
    return {
      name,
      path: target,
      type: 'image',
      size: stat.size,
      modified: stat.mtime.toISOString(),
      dataUrl: `data:${mime};base64,${buf.toString('base64')}`,
    };
  }

  if (stat.size > MAX_TEXT_PREVIEW_BYTES) {
    return { name, path: target, type: 'too_large', size: stat.size, maxSize: MAX_TEXT_PREVIEW_BYTES };
  }

  const buf = await fsp.readFile(target);
  // Heuristic binary check: null byte in first 4KB
  const sample = buf.subarray(0, Math.min(buf.length, 4096));
  const isBinary = !TEXT_EXTS.has(ext) && sample.includes(0);
  if (isBinary) {
    return { name, path: target, type: 'binary', size: stat.size, modified: stat.mtime.toISOString() };
  }

  return {
    name,
    path: target,
    type: 'text',
    ext,
    size: stat.size,
    modified: stat.mtime.toISOString(),
    content: buf.toString('utf8'),
  };
}

async function saveTextFile(inputPath, content, fileRoot = null) {
  const check = resolveSafePath(inputPath, fileRoot);
  if (!check.valid) throw new Error(check.error);
  await fsp.writeFile(check.resolved, String(content ?? ''), 'utf8');
  const stat = await fsp.stat(check.resolved);
  return { path: check.resolved, size: stat.size, modified: stat.mtime.toISOString() };
}

async function createFolder(parentPath, folderName, fileRoot = null) {
  const nameCheck = validateFilename(folderName);
  if (!nameCheck.valid) throw new Error(nameCheck.error);
  const parentCheck = resolveSafePath(parentPath, fileRoot);
  if (!parentCheck.valid) throw new Error(parentCheck.error);

  const target = path.join(parentCheck.resolved, nameCheck.name);
  const targetCheck = resolveSafePath(target, fileRoot);
  if (!targetCheck.valid) throw new Error(targetCheck.error);

  await fsp.mkdir(targetCheck.resolved, { recursive: false });
  return { path: targetCheck.resolved, name: nameCheck.name };
}

async function renameItem(targetPath, newName, fileRoot = null) {
  const nameCheck = validateFilename(newName);
  if (!nameCheck.valid) throw new Error(nameCheck.error);
  const oldCheck = resolveSafePath(targetPath, fileRoot);
  if (!oldCheck.valid) throw new Error(oldCheck.error);

  const newTarget = path.join(path.dirname(oldCheck.resolved), nameCheck.name);
  const newCheck = resolveSafePath(newTarget, fileRoot);
  if (!newCheck.valid) throw new Error(newCheck.error);

  await fsp.rename(oldCheck.resolved, newCheck.resolved);
  return { oldPath: oldCheck.resolved, newPath: newCheck.resolved };
}

async function deleteItem(targetPath, fileRoot = null) {
  const check = resolveSafePath(targetPath, fileRoot);
  if (!check.valid) throw new Error(check.error);

  const resolved = check.resolved;
  const parsedRoot = path.parse(resolved).root;
  if (resolved === parsedRoot || (fileRoot && resolved === path.resolve(fileRoot))) {
    throw new Error('Cannot delete root directory.');
  }
  await fsp.rm(resolved, { recursive: true, force: false });
  return { deleted: resolved };
}

function getDownloadStreamInfo(inputPath, fileRoot = null) {
  const check = resolveSafePath(inputPath, fileRoot);
  if (!check.valid) throw new Error(check.error);
  const stat = fs.statSync(check.resolved);
  if (stat.isDirectory()) throw new Error('Cannot download a directory directly.');
  return { path: check.resolved, name: path.basename(check.resolved), size: stat.size };
}

module.exports = {
  listDirectory,
  previewFile,
  saveTextFile,
  createFolder,
  renameItem,
  deleteItem,
  getDownloadStreamInfo,
};
