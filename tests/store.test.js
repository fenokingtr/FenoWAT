const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const os = require('os');
const fs = require('fs');
const path = require('path');

const { createJsonStore } = require('../src/store/jsonStore');
const { createSchedulerService } = require('../src/services/schedulerService');

describe('JSON Persistence Store & Scheduler', () => {
  it('persists settings, audit logs, and custom macros across reloads', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fenowat-store-'));
    try {
      const store1 = createJsonStore(tmpDir, false);
      assert.equal(store1.isReadOnly(), false);

      store1.updateSettings({ securityMode: 'readonly', alertThresholds: { cpu: 92 } });
      store1.addAuditEntry({ action: 'test.event', detail: 'Hello audit' });
      const macro = store1.addMacro({ label: 'Echo Test', command: 'echo ok' });

      // Reload from disk
      const store2 = createJsonStore(tmpDir, false);
      assert.equal(store2.isReadOnly(), true);
      assert.equal(store2.getSettings().alertThresholds.cpu, 92);
      assert.equal(store2.getAuditLog()[0].action, 'test.event');
      assert.ok(store2.getMacros().some(m => m.id === macro.id));
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('creates, executes, and records history for scheduled tasks and respects read-only mode', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fenowat-sched-'));
    try {
      const store = createJsonStore(tmpDir, false);
      const scheduler = createSchedulerService(store);
      scheduler.init();

      const task = scheduler.createTask({
        name: 'Echo Hello',
        command: 'echo fenowat-cron-ok',
        schedule: '*/15 * * * *',
        enabled: true,
      });

      const runRes = await scheduler.runNow(task.id);
      assert.equal(runRes.exitCode, 0);
      assert.match(runRes.output, /fenowat-cron-ok/);

      // Switch to read-only and ensure scheduled execution is skipped
      store.updateSettings({ securityMode: 'readonly' });
      const skippedRes = await scheduler.runNow(task.id);
      assert.equal(skippedRes.exitCode, -1);

      assert.throws(() => scheduler.createTask({ name: 'Bad', command: 'echo', schedule: 'invalid cron' }));

      scheduler.deleteTask(task.id);
      assert.equal(scheduler.listTasks().length, 0);
      scheduler.shutdown();
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
