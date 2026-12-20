import test from 'node:test';
import assert from 'node:assert/strict';
import { originalWorkspace } from '../src/lib/original-plan.js';
import { offsetDay } from '../src/lib/dates.js';
import { changesRecordedDoses, medicineLabel, scheduleFor } from '../src/lib/tracker.js';
import { readBackup } from '../src/lib/storage.js';
import { dueReminders } from '../src/lib/reminders.js';

test('medicine labels compact strengths and display matching name suffixes only once', () => {
    for (const name of ['Medrol', 'Medrol 16', 'Medrol 16 mg', 'Medrol (16mg)']) {
        assert.equal(medicineLabel({ name, strength: '16 mg' }), 'Medrol (16mg)');
    }
    assert.equal(medicineLabel({ name: 'B 12', strength: '500 mcg' }), 'B 12 (500mcg)');
    assert.equal(medicineLabel({ name: 'Calcirol', strength: '60,000 IU' }), 'Calcirol (60,000IU)');
    assert.equal(medicineLabel({ name: 'Palmiges', strength: '' }), 'Palmiges');
});

test('original course preserves all thirty days, taper boundary and weekly sachets', () => {
    const state = originalWorkspace();
    assert.deepEqual(readBackup(state), state);
    for (let i = 0; i < 30; i++) {
        const rows = scheduleFor(state, offsetDay('2026-12-13', i));
        assert.equal(rows.length, 13 + Number(i < 10) + Number(i % 7 === 0));
        assert.equal(rows.filter((r) => r.medicine.id === 'calcirol').length, Number(i % 7 === 0));
        assert.equal(rows.filter((r) => r.key === 'original/medrol-taper/afternoon').length, Number(i < 10));
        assert.equal(rows.find((r) => r.key === 'original/mycofit/morning').quantity, 2);
    }
    assert.deepEqual(scheduleFor(state, '2027-01-12'), []);
});

test('legacy exports preserve timestamps, symptoms, appearance and evening reminder', () => {
    const log = { pain: 3, balance: 4, energy: 2, effects: ['Acidity'], note: 'Original entry' };
    const state = readBackup({
        doses: { '2026-12-13': { medrol_pm: '2:05 PM', mycofit_nt: '9:15 PM' } },
        logs: { '2026-12-13': log },
        theme: 'dark',
        reminders: { enabled: true, night: '21:15' },
    });
    const doses = scheduleFor(state, '2026-12-13');
    assert.equal(doses.find((r) => r.key === 'original/medrol-taper/afternoon').taken, '2:05 PM');
    assert.equal(doses.find((r) => r.key === 'original/mycofit/evening').taken, '9:15 PM');
    assert.deepEqual(state.logs['2026-12-13'], log);
    assert.equal(state.reminders.evening, '21:15');
    assert.equal(state.theme, 'dark');
});

test('backup validation rejects broken references and inverted medicine ranges', () => {
    const state = originalWorkspace();
    state.plans[0].items[0].medicineId = 'absent';
    assert.throws(() => readBackup(state));
    state.plans[0].items[0].medicineId = 'pantocid';
    state.plans[0].items[0].start = '2027-02-01';
    assert.throws(() => readBackup(state));
});

test('editing a course preserves logged quantities while allowing future date changes', () => {
    const state = originalWorkspace();
    state.doses['2026-12-13'] = { 'original/mycofit/morning': '9:00 AM' };
    const plan = structuredClone(state.plans[0]);
    plan.end = '2027-01-10';
    assert.equal(changesRecordedDoses(state, plan), false);
    plan.items.find((item) => item.id === 'mycofit').amounts.morning = 1;
    assert.equal(changesRecordedDoses(state, plan), true);
});

test('visit reminders catch up on reopening and avoid repeats and completed visits', () => {
    const state = originalWorkspace();
    assert.equal(dueReminders(state, new Date(2027, 0, 10, 15)).length, 0);
    const due = dueReminders(state, new Date(2027, 0, 11, 15));
    assert.equal(due.length, 1);
    state.delivered[due[0].key] = true;
    assert.equal(dueReminders(state, new Date(2027, 0, 12, 12)).length, 0);
    state.delivered = {};
    state.visits[0].done = true;
    assert.equal(dueReminders(state, new Date(2027, 0, 12, 12)).length, 0);
});
