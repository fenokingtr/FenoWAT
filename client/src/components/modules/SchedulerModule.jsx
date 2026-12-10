import React, { useState, useEffect } from 'react';
import { Clock, Plus, Play, Trash2, Power, ChevronDown, ChevronUp } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useSocket } from '../../context/SocketContext';
import { apiRequest } from '../../lib/api';
import { formatDateTime } from '../../lib/format';

export function SchedulerModule() {
  const { isReadOnly, t, lang, addToast } = useApp();
  const { latestTasks } = useSocket();
  const [tasks, setTasks] = useState([]);
  const [name, setName] = useState('');
  const [command, setCommand] = useState('');
  const [schedule, setSchedule] = useState('*/5 * * * *');
  const [expandedId, setExpandedId] = useState(null);
  const [runningId, setRunningId] = useState(null);

  const loadTasks = async () => {
    try {
      const data = await apiRequest('/scheduler/tasks');
      setTasks(data.tasks || []);
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  useEffect(() => {
    loadTasks();
  }, []);

  useEffect(() => {
    if (latestTasks) setTasks(latestTasks);
  }, [latestTasks]);

  const createTask = async (e) => {
    e.preventDefault();
    if (!name.trim() || !command.trim() || !schedule.trim()) return;
    try {
      const { task } = await apiRequest('/scheduler/tasks', {
        method: 'POST',
        body: { name, command, schedule, enabled: true },
      });
      setTasks(prev => [...prev, task]);
      setName('');
      setCommand('');
      addToast(`Task "${task.name}" created`, 'success');
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const toggleTask = async (task) => {
    try {
      const { task: updated } = await apiRequest(`/scheduler/tasks/${task.id}`, {
        method: 'PATCH',
        body: { enabled: !task.enabled },
      });
      setTasks(prev => prev.map(x => (x.id === task.id ? updated : x)));
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const runNow = async (task) => {
    setRunningId(task.id);
    try {
      await apiRequest(`/scheduler/tasks/${task.id}/run`, { method: 'POST' });
      addToast(`Executed "${task.name}"`, 'success');
      setExpandedId(task.id);
      loadTasks();
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setRunningId(null);
    }
  };

  const removeTask = async (id) => {
    try {
      await apiRequest(`/scheduler/tasks/${id}`, { method: 'DELETE' });
      setTasks(prev => prev.filter(x => x.id !== id));
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const presets = [
    { label: t.scheduler.everyMin, expr: '* * * * *' },
    { label: t.scheduler.every5Min, expr: '*/5 * * * *' },
    { label: t.scheduler.hourly, expr: '0 * * * *' },
    { label: t.scheduler.daily, expr: '0 3 * * *' },
  ];

  return (
    <div className="space-y-4 animate-fade-in">
      {!isReadOnly && (
        <form onSubmit={createTask} className="fw-card p-4 space-y-3">
          <h2 className="text-sm font-semibold flex items-center gap-2">
            <Clock className="w-4 h-4 text-[var(--accent)]" />
            {t.scheduler.create}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t.scheduler.taskName}
              className="fw-input px-3 py-2 text-xs md:col-span-3"
            />
            <input
              type="text"
              value={command}
              onChange={(e) => setCommand(e.target.value)}
              placeholder={t.scheduler.command}
              className="fw-input px-3 py-2 text-xs font-mono md:col-span-5"
            />
            <input
              type="text"
              value={schedule}
              onChange={(e) => setSchedule(e.target.value)}
              placeholder="*/5 * * * *"
              className="fw-input px-3 py-2 text-xs font-mono md:col-span-2"
            />
            <button type="submit" className="fw-btn fw-btn-primary text-xs md:col-span-2">
              <Plus className="w-3.5 h-3.5" />
              {t.scheduler.create}
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="text-[var(--text-muted)]">{t.scheduler.presets}:</span>
            {presets.map((p) => (
              <button
                key={p.expr}
                type="button"
                onClick={() => setSchedule(p.expr)}
                className="fw-btn fw-btn-secondary py-0.5 px-2 text-[11px]"
              >
                {p.label} <code className="font-mono text-[var(--text-muted)]">({p.expr})</code>
              </button>
            ))}
          </div>
        </form>
      )}

      <div className="space-y-2.5">
        {tasks.map((task) => {
          const isOpen = expandedId === task.id;
          return (
            <div key={task.id} className="fw-card p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold">{task.name}</span>
                    <span className="fw-badge bg-[var(--bg-surface-2)] text-[var(--text-secondary)] font-mono">
                      {task.schedule}
                    </span>
                    <span
                      className="fw-badge"
                      style={{
                        backgroundColor: task.enabled ? 'var(--ok-soft)' : 'var(--bg-surface-2)',
                        color: task.enabled ? 'var(--ok)' : 'var(--text-muted)',
                      }}
                    >
                      {task.enabled ? t.app.enabled : t.app.disabled}
                    </span>
                  </div>
                  <div className="text-xs font-mono text-[var(--text-muted)] mt-1 break-all">$ {task.command}</div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={isReadOnly || runningId === task.id}
                    onClick={() => runNow(task)}
                    className="fw-btn fw-btn-secondary py-1 px-2.5 text-xs"
                  >
                    <Play className="w-3 h-3 fill-current" />
                    {runningId === task.id ? t.app.loading : t.scheduler.runNow}
                  </button>
                  <button
                    type="button"
                    disabled={isReadOnly}
                    onClick={() => toggleTask(task)}
                    className="fw-btn fw-btn-secondary p-1.5"
                    title="Toggle"
                  >
                    <Power className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setExpandedId(isOpen ? null : task.id)}
                    className="fw-btn fw-btn-ghost p-1.5"
                    title={t.scheduler.history}
                  >
                    {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </button>
                  {!isReadOnly && (
                    <button
                      type="button"
                      onClick={() => removeTask(task.id)}
                      className="fw-btn fw-btn-ghost p-1.5 hover:text-[var(--danger)]"
                      title={t.app.delete}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div className="text-[11px] font-mono text-[var(--text-muted)]">
                {t.scheduler.lastRun}: {task.lastRun ? formatDateTime(task.lastRun, lang) : t.scheduler.never}
                {task.lastExitCode !== null && task.lastExitCode !== undefined && ` · exit ${task.lastExitCode}`}
              </div>

              {isOpen && (
                <div className="pt-2 border-t border-[var(--border-subtle)] space-y-2">
                  <div className="text-xs font-semibold text-[var(--text-secondary)]">{t.scheduler.history}</div>
                  {task.history?.length ? (
                    task.history.slice(0, 6).map((h, i) => (
                      <div key={i} className="fw-terminal p-2.5 text-[11px] font-mono space-y-1">
                        <div className="flex items-center justify-between text-zinc-400">
                          <span>{formatDateTime(h.timestamp, lang)} ({h.trigger})</span>
                          <span className={h.exitCode === 0 ? 'text-emerald-400' : 'text-rose-400'}>
                            exit {h.exitCode} · {h.durationMs}ms
                          </span>
                        </div>
                        <pre className="whitespace-pre-wrap text-zinc-200 max-h-32 overflow-auto">{h.output}</pre>
                      </div>
                    ))
                  ) : (
                    <div className="text-xs text-[var(--text-muted)]">{t.scheduler.never}</div>
                  )}
                </div>
              )}
            </div>
          );
        })}

        {!tasks.length && (
          <div className="fw-card p-10 text-center text-xs text-[var(--text-muted)]">{t.scheduler.noTasks}</div>
        )}
      </div>
    </div>
  );
}
