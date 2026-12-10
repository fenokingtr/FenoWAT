const crypto = require('crypto');
const os = require('os');
const { exec } = require('child_process');
const cron = require('node-cron');

const MAX_TASK_HISTORY = 20;

function createSchedulerService(store, onTaskUpdate = () => {}) {
  const activeJobs = new Map(); // taskId -> cronTask

  function runTaskCommand(task, trigger = 'schedule') {
    return new Promise((resolve) => {
      if (store.isReadOnly()) {
        const entry = {
          timestamp: new Date().toISOString(),
          trigger,
          exitCode: -1,
          output: 'Skipped: server is in Read-Only mode.',
          durationMs: 0,
        };
        recordExecution(task.id, entry);
        return resolve(entry);
      }

      const start = Date.now();
      const shell = os.platform() === 'win32' ? (process.env.COMSPEC || 'cmd.exe') : (process.env.SHELL || '/bin/bash');

      exec(task.command, { shell, timeout: 60_000, maxBuffer: 512 * 1024 }, (err, stdout, stderr) => {
        const durationMs = Date.now() - start;
        const output = (stdout || stderr || (err ? err.message : '(no output)')).slice(0, 4000);
        const entry = {
          timestamp: new Date().toISOString(),
          trigger,
          exitCode: err ? (typeof err.code === 'number' ? err.code : 1) : 0,
          output,
          durationMs,
        };
        recordExecution(task.id, entry);
        store.addAuditEntry({
          action: 'scheduler.executed',
          category: 'scheduler',
          detail: `Task "${task.name}" (${trigger}) exited with code ${entry.exitCode}`,
          status: entry.exitCode === 0 ? 'success' : 'error',
        });
        resolve(entry);
      });
    });
  }

  function recordExecution(taskId, entry) {
    const tasks = store.getTasks();
    const idx = tasks.findIndex(t => t.id === taskId);
    if (idx === -1) return;
    tasks[idx].lastRun = entry.timestamp;
    tasks[idx].lastExitCode = entry.exitCode;
    tasks[idx].history = [entry, ...(tasks[idx].history || [])].slice(0, MAX_TASK_HISTORY);
    store.saveTasks(tasks);
    onTaskUpdate(tasks);
  }

  function scheduleJob(task) {
    stopJob(task.id);
    if (!task.enabled) return;
    if (!cron.validate(task.schedule)) return;

    const job = cron.schedule(task.schedule, () => {
      const latest = store.getTasks().find(t => t.id === task.id);
      if (latest && latest.enabled) {
        runTaskCommand(latest, 'schedule');
      }
    });
    activeJobs.set(task.id, job);
  }

  function stopJob(taskId) {
    const existing = activeJobs.get(taskId);
    if (existing) {
      existing.stop();
      activeJobs.delete(taskId);
    }
  }

  function init() {
    const tasks = store.getTasks();
    for (const task of tasks) {
      if (task.enabled) scheduleJob(task);
    }
  }

  function listTasks() {
    return store.getTasks();
  }

  function createTask({ name, command, schedule, enabled = true }) {
    const cleanName = String(name ?? '').trim();
    const cleanCmd = String(command ?? '').trim();
    const cleanSched = String(schedule ?? '').trim();

    if (!cleanName) throw new Error('Task name is required.');
    if (!cleanCmd) throw new Error('Command is required.');
    if (!cron.validate(cleanSched)) {
      throw new Error('Invalid cron expression (e.g. "*/5 * * * *" for every 5 minutes).');
    }

    const task = {
      id: `task-${crypto.randomUUID().slice(0, 8)}`,
      name: cleanName.slice(0, 80),
      command: cleanCmd.slice(0, 500),
      schedule: cleanSched,
      enabled: Boolean(enabled),
      createdAt: new Date().toISOString(),
      lastRun: null,
      lastExitCode: null,
      history: [],
    };

    const tasks = store.getTasks();
    tasks.push(task);
    store.saveTasks(tasks);
    scheduleJob(task);
    onTaskUpdate(tasks);
    return task;
  }

  function toggleTask(taskId, enabled) {
    const tasks = store.getTasks();
    const task = tasks.find(t => t.id === taskId);
    if (!task) throw new Error('Task not found.');
    task.enabled = Boolean(enabled);
    store.saveTasks(tasks);
    scheduleJob(task);
    onTaskUpdate(tasks);
    return task;
  }

  function deleteTask(taskId) {
    stopJob(taskId);
    const tasks = store.getTasks();
    const filtered = tasks.filter(t => t.id !== taskId);
    if (filtered.length === tasks.length) throw new Error('Task not found.');
    store.saveTasks(filtered);
    onTaskUpdate(filtered);
    return true;
  }

  async function runNow(taskId) {
    const task = store.getTasks().find(t => t.id === taskId);
    if (!task) throw new Error('Task not found.');
    return runTaskCommand(task, 'manual');
  }

  function shutdown() {
    for (const job of activeJobs.values()) {
      job.stop();
    }
    activeJobs.clear();
  }

  return { init, listTasks, createTask, toggleTask, deleteTask, runNow, shutdown };
}

module.exports = { createSchedulerService };
