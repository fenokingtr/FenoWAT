import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Folder,
  FileText,
  Image as ImageIcon,
  File as FileIcon,
  ChevronRight,
  ArrowUp,
  Home,
  FolderPlus,
  Upload,
  Download,
  Trash2,
  Edit3,
  Eye,
  RefreshCw,
  Search,
  Save,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { apiRequest, getDownloadUrl } from '../../lib/api';
import { formatBytes, formatDateTime } from '../../lib/format';
import { ConfirmModal } from '../ui/ConfirmModal';

export function FileExplorerModule() {
  const { isReadOnly, t, lang, addToast } = useApp();
  const [dirData, setDirData] = useState(null);
  const [currentPath, setCurrentPath] = useState('');
  const [pathInput, setPathInput] = useState('');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('name');
  const [loading, setLoading] = useState(false);
  const [dragging, setDragging] = useState(false);

  // Preview / Editor state
  const [preview, setPreview] = useState(null);
  const [editContent, setEditContent] = useState('');
  const [saving, setSaving] = useState(false);

  // Action dialogs
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [inlineDialog, setInlineDialog] = useState(null); // { type: 'mkdir' | 'rename', target?, value }

  const fileInputRef = useRef(null);

  const loadDir = async (target = '') => {
    setLoading(true);
    try {
      const qs = target ? `?path=${encodeURIComponent(target)}` : '';
      const data = await apiRequest(`/files/list${qs}`);
      setDirData(data);
      setCurrentPath(data.path);
      setPathInput(data.path);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDir('');
  }, []);

  const filteredItems = useMemo(() => {
    const items = dirData?.items || [];
    const q = search.trim().toLowerCase();
    const list = q ? items.filter(i => i.name.toLowerCase().includes(q)) : [...items];
    list.sort((a, b) => {
      if (a.isDirectory !== b.isDirectory) return a.isDirectory ? -1 : 1;
      if (sortBy === 'size') return b.size - a.size;
      if (sortBy === 'modified') return (b.modified || '').localeCompare(a.modified || '');
      return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
    });
    return list;
  }, [dirData, search, sortBy]);

  const openPreview = async (item) => {
    try {
      const data = await apiRequest(`/files/preview?path=${encodeURIComponent(item.path)}`);
      setPreview(data);
      if (data.type === 'text') setEditContent(data.content || '');
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleSaveFile = async () => {
    if (!preview || isReadOnly) return;
    setSaving(true);
    try {
      await apiRequest('/files/content', {
        method: 'PUT',
        body: { path: preview.path, content: editContent },
      });
      addToast(t.files.saved, 'success');
      loadDir(currentPath);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleUploadFiles = async (fileList) => {
    if (!fileList?.length || isReadOnly) return;
    const formData = new FormData();
    formData.append('directory', currentPath);
    for (const file of fileList) {
      formData.append('files', file);
    }
    try {
      const res = await apiRequest(`/files/upload?directory=${encodeURIComponent(currentPath)}`, {
        method: 'POST',
        body: formData,
        isFormData: true,
      });
      addToast(`${res.uploaded?.length || 0} ${t.files.uploaded}`, 'success');
      loadDir(currentPath);
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleInlineSubmit = async (e) => {
    e.preventDefault();
    if (!inlineDialog?.value.trim()) return;
    try {
      if (inlineDialog.type === 'mkdir') {
        await apiRequest('/files/mkdir', {
          method: 'POST',
          body: { parentPath: currentPath, name: inlineDialog.value.trim() },
        });
      } else if (inlineDialog.type === 'rename') {
        await apiRequest('/files/rename', {
          method: 'POST',
          body: { targetPath: inlineDialog.target.path, newName: inlineDialog.value.trim() },
        });
      }
      setInlineDialog(null);
      loadDir(currentPath);
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await apiRequest(`/files/delete?path=${encodeURIComponent(deleteTarget.path)}`, {
        method: 'DELETE',
      });
      loadDir(currentPath);
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const iconForItem = (item) => {
    if (item.isDirectory) return <Folder className="w-4 h-4 text-[var(--accent)] shrink-0" />;
    if (item.previewType === 'image') return <ImageIcon className="w-4 h-4 text-[var(--info)] shrink-0" />;
    if (item.previewType === 'text') return <FileText className="w-4 h-4 text-[var(--text-secondary)] shrink-0" />;
    return <FileIcon className="w-4 h-4 text-[var(--text-muted)] shrink-0" />;
  };

  return (
    <div
      className="space-y-3.5 animate-fade-in"
      onDragOver={(e) => {
        e.preventDefault();
        if (!isReadOnly) setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        if (!isReadOnly && e.dataTransfer?.files?.length) {
          handleUploadFiles(e.dataTransfer.files);
        }
      }}
    >
      {/* Navigation & Actions Toolbar */}
      <div className="fw-card p-3 space-y-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!dirData?.parent}
            onClick={() => dirData?.parent && loadDir(dirData.parent)}
            className="fw-btn fw-btn-secondary px-2.5 py-1.5 text-xs"
            title={t.files.up}
          >
            <ArrowUp className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => loadDir(dirData?.home || '')}
            className="fw-btn fw-btn-secondary px-2.5 py-1.5 text-xs"
            title={t.files.home}
          >
            <Home className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => loadDir(dirData?.cwd || '')}
            className="fw-btn fw-btn-secondary px-2.5 py-1.5 text-xs hidden sm:inline-flex"
          >
            {t.files.cwd}
          </button>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              loadDir(pathInput);
            }}
            className="flex-1 flex items-center gap-1.5 min-w-[200px]"
          >
            <input
              type="text"
              value={pathInput}
              onChange={(e) => setPathInput(e.target.value)}
              className="fw-input flex-1 px-2.5 py-1.5 text-xs font-mono"
            />
            <button type="submit" className="fw-btn fw-btn-secondary px-2.5 py-1.5 text-xs">
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </form>

          {!isReadOnly && (
            <>
              <button
                type="button"
                onClick={() => setInlineDialog({ type: 'mkdir', value: '' })}
                className="fw-btn fw-btn-secondary px-2.5 py-1.5 text-xs"
              >
                <FolderPlus className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{t.files.newFolder}</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="fw-btn fw-btn-primary px-2.5 py-1.5 text-xs"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{t.files.upload}</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                className="hidden"
                onChange={(e) => {
                  handleUploadFiles(e.target.files);
                  e.target.value = '';
                }}
              />
            </>
          )}
        </div>

        {/* Breadcrumbs */}
        {dirData?.breadcrumbs?.length > 0 && (
          <div className="flex items-center gap-1 overflow-x-auto text-xs pt-1 border-t border-[var(--border-subtle)]">
            {dirData.breadcrumbs.map((crumb, idx) => (
              <React.Fragment key={crumb.path}>
                {idx > 0 && <ChevronRight className="w-3 h-3 text-[var(--text-muted)] shrink-0" />}
                <button
                  type="button"
                  onClick={() => loadDir(crumb.path)}
                  className="px-1.5 py-0.5 rounded hover:bg-[var(--bg-surface-2)] font-mono text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer shrink-0"
                >
                  {crumb.name}
                </button>
              </React.Fragment>
            ))}
          </div>
        )}
      </div>

      {/* Inline mkdir / rename prompt */}
      {inlineDialog && (
        <form onSubmit={handleInlineSubmit} className="fw-card p-3 flex flex-wrap items-center gap-2 animate-fade-in">
          <span className="text-xs font-medium text-[var(--text-secondary)]">
            {inlineDialog.type === 'mkdir' ? t.files.folderNamePrompt : t.files.renamePrompt}
          </span>
          <input
            type="text"
            value={inlineDialog.value}
            onChange={(e) => setInlineDialog(prev => ({ ...prev, value: e.target.value }))}
            className="fw-input px-2.5 py-1.5 text-xs flex-1 min-w-[180px]"
            autoFocus
          />
          <button type="submit" className="fw-btn fw-btn-primary py-1.5 px-3 text-xs">{t.app.save}</button>
          <button type="button" onClick={() => setInlineDialog(null)} className="fw-btn fw-btn-secondary py-1.5 px-3 text-xs">
            {t.app.cancel}
          </button>
        </form>
      )}

      {/* Search & Sort + Drop Zone */}
      <div
        className={`fw-card overflow-hidden transition-colors ${
          dragging ? 'ring-2 ring-[var(--accent)]' : ''
        }`}
      >
        <div className="p-3 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.files.search}
              className="fw-input w-full pl-8 pr-3 py-1.5 text-xs"
            />
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="text-[var(--text-muted)] hidden md:inline">{t.files.dropHint}</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="fw-input px-2 py-1.5 text-xs"
            >
              <option value="name">{t.files.name}</option>
              <option value="size">{t.files.size}</option>
              <option value="modified">{t.files.modified}</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto max-h-[58vh] overflow-y-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 bg-[var(--bg-surface-2)] text-[var(--text-muted)] border-b border-[var(--border-subtle)]">
              <tr>
                <th className="py-2.5 px-3 font-medium">{t.files.name}</th>
                <th className="py-2.5 px-3 font-medium w-24 text-right">{t.files.size}</th>
                <th className="py-2.5 px-3 font-medium w-40 hidden sm:table-cell">{t.files.modified}</th>
                <th className="py-2.5 px-3 font-medium w-16 hidden md:table-cell">{t.files.perms}</th>
                <th className="py-2.5 px-3 font-medium w-36 text-right">{t.app.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {filteredItems.map((item) => (
                <tr key={item.path} className="hover:bg-[var(--bg-surface-2)]/70 transition-colors">
                  <td className="py-2 px-3">
                    <button
                      type="button"
                      onClick={() => (item.isDirectory ? loadDir(item.path) : openPreview(item))}
                      className="flex items-center gap-2 text-left cursor-pointer hover:text-[var(--accent-text)] max-w-[320px] sm:max-w-md"
                    >
                      {iconForItem(item)}
                      <span className="truncate font-medium">{item.name}</span>
                    </button>
                  </td>
                  <td className="py-2 px-3 text-right font-mono text-[var(--text-muted)] tabular-nums">
                    {item.isDirectory ? '—' : formatBytes(item.size)}
                  </td>
                  <td className="py-2 px-3 font-mono text-[var(--text-muted)] hidden sm:table-cell">
                    {formatDateTime(item.modified, lang)}
                  </td>
                  <td className="py-2 px-3 font-mono text-[var(--text-muted)] hidden md:table-cell">
                    {item.permissions || '—'}
                  </td>
                  <td className="py-2 px-3">
                    <div className="flex items-center justify-end gap-1">
                      {!item.isDirectory && (
                        <>
                          <button
                            type="button"
                            onClick={() => openPreview(item)}
                            className="fw-btn fw-btn-ghost p-1"
                            title={t.files.preview}
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <a
                            href={getDownloadUrl(item.path)}
                            download={item.name}
                            className="fw-btn fw-btn-ghost p-1"
                            title={t.files.download}
                          >
                            <Download className="w-3.5 h-3.5" />
                          </a>
                        </>
                      )}
                      {!isReadOnly && (
                        <>
                          <button
                            type="button"
                            onClick={() => setInlineDialog({ type: 'rename', target: item, value: item.name })}
                            className="fw-btn fw-btn-ghost p-1"
                            title={t.files.rename}
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(item)}
                            className="fw-btn fw-btn-ghost p-1 hover:text-[var(--danger)]"
                            title={t.app.delete}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {!filteredItems.length && (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-[var(--text-muted)]">
                    {loading ? t.app.loading : t.app.noData}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Preview & Inline Text Editor Modal */}
      {preview && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-fade-in">
          <div className="fw-card max-w-4xl w-full max-h-[88vh] flex flex-col overflow-hidden" style={{ boxShadow: 'var(--shadow-modal)' }}>
            <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-sm font-semibold truncate">{preview.name}</h3>
                <p className="text-[11px] font-mono text-[var(--text-muted)] truncate">
                  {preview.path} · {formatBytes(preview.size)}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {preview.type === 'text' && !isReadOnly && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleSaveFile}
                    className="fw-btn fw-btn-primary py-1.5 px-3 text-xs"
                  >
                    <Save className="w-3.5 h-3.5" />
                    {saving ? t.app.loading : t.app.save}
                  </button>
                )}
                <a href={getDownloadUrl(preview.path)} download={preview.name} className="fw-btn fw-btn-secondary py-1.5 px-2.5 text-xs">
                  <Download className="w-3.5 h-3.5" />
                </a>
                <button type="button" onClick={() => setPreview(null)} className="fw-btn fw-btn-ghost p-1.5">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-4 flex-1 overflow-auto">
              {preview.type === 'image' && (
                <div className="flex justify-center">
                  <img src={preview.dataUrl} alt={preview.name} className="max-h-[68vh] rounded-lg border border-[var(--border-subtle)]" />
                </div>
              )}
              {preview.type === 'text' && (
                <textarea
                  value={editContent}
                  onChange={(e) => setEditContent(e.target.value)}
                  readOnly={isReadOnly}
                  className="fw-terminal w-full min-h-[55vh] p-3 font-mono text-xs leading-relaxed resize-y focus:outline-none"
                  spellCheck={false}
                />
              )}
              {preview.type === 'binary' && (
                <div className="py-12 text-center text-sm text-[var(--text-secondary)]">{t.files.binaryNotice}</div>
              )}
              {preview.type === 'too_large' && (
                <div className="py-12 text-center text-sm text-[var(--text-secondary)]">{t.files.tooLargeNotice}</div>
              )}
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title={t.app.delete}
        description={`${t.files.deleteConfirm} (${deleteTarget?.name || ''})`}
        confirmLabel={t.app.delete}
        danger
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
