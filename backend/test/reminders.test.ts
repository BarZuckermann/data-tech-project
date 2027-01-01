import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { sendingSlot } from '../src/reminders.js';

describe('sendingSlot', () => {
  it('has two slots a day, at 9:00 and 17:00 in Israel', () => {
    const slots = new Set<string>();
    for (let m = 0; m < 24 * 60; m += 15) {
      const slot = sendingSlot(new Date(Date.UTC(2026, 11, 30, 22, m))); // Dec 31 in Israel
      if (slot) slots.add(slot);
    }
    assert.deepEqual([...slots], ['2026-12-31 9', '2026-12-31 17']);
  });

  it('follows summer time', () => {
    assert.equal(sendingSlot(new Date('2026-07-01T06:30:00Z')), '2026-07-01 9');
    assert.equal(sendingSlot(new Date('2026-07-01T07:00:00Z')), undefined);
  });

  it('is empty at night', () => {
    assert.equal(sendingSlot(new Date('2026-12-31T00:00:00Z')), undefined);
  });
});
