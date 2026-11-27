import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { setTimeout as pause } from 'node:timers/promises';
import { startMemoryCleanupSchedule } from '../src/services/memory_cleanup_schedule.service.js';

test('scheduler waits for the previous scan and stops scheduling when closed', async () => {
  const children = [];
  const stop = startMemoryCleanupSchedule({ delay: 1, interval: 1, run: () => {
    const child = new EventEmitter();
    child.kill = () => child.emit('close');
    children.push(child);
    return child;
  } });
  try {
    await pause(30);
    assert.equal(children.length, 1);
    children[0].emit('close');
    await pause(30);
    assert.equal(children.length, 2);
    stop();
    await pause(20);
    assert.equal(children.length, 2);
  } finally { stop(); }
});
