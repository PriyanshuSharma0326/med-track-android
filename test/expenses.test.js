import test from 'node:test';
import assert from 'node:assert/strict';
import { originalWorkspace } from '../src/lib/original-plan.js';
import { emptyWorkspace } from '../src/lib/workspace.js';
import { readBackup, upgradeLocalWorkspace } from '../src/lib/storage.js';
import { validQuantity } from '../src/lib/tracker.js';
import {
    adjustStock,
    periodRange,
    purchasedUnits,
    remainingUnits,
    shiftPeriod,
    spendingReport,
} from '../src/lib/expenses.js';

const medicine = { id: 'personal', name: 'My medicine', form: 'Tablet', color: 'sage', strength: '1 g' };
const purchase = {
    id: 'receipt',
    date: '2024-02-29',
    kind: 'medicine',
    subtype: '',
    note: '',
    amount: 12999,
    items: [
        { medicineId: 'personal', packets: 2, perPacket: 10 },
        { medicineId: 'personal', packets: 1, perPacket: 15 },
    ],
};
const hospital = {
    id: 'scan',
    date: '2024-03-01',
    kind: 'hospital',
    subtype: 'Scan',
    note: '',
    amount: 15000,
    items: [],
};

test('fresh and unused upgraded workspaces start empty; explicit backup includes chosen records', () => {
    const sample = originalWorkspace();
    const old = { ...sample, version: 1 };
    delete old.expenses;
    assert.deepEqual(upgradeLocalWorkspace(old), emptyWorkspace());
    old.medicines.push(medicine);
    assert.deepEqual(upgradeLocalWorkspace(old).medicines, [medicine]);
    assert.equal(readBackup(old).plans.length, 1);
    old.doses['2026-12-13'] = { 'original/medrol/morning': '8:00 AM' };
    assert.equal(upgradeLocalWorkspace(old).plans.length, 1);
    assert.equal(upgradeLocalWorkspace(old).medicines.length, 11);
});

test('purchase totals use packets and corrections; restore validates inventory references', () => {
    const state = { ...emptyWorkspace(), medicines: [medicine], expenses: [purchase, hospital] };
    assert.deepEqual(readBackup(JSON.parse(JSON.stringify(state))), state);
    assert.equal(purchasedUnits(state.expenses).get('personal'), 35);
    assert.equal(purchasedUnits([hospital]).size, 0);
    for (const invalid of [{ packets: 0 }, { perPacket: 1.5 }, { medicineId: 'missing' }]) {
        const copy = structuredClone(state);
        Object.assign(copy.expenses[0].items[0], invalid);
        assert.throws(() => readBackup(copy));
    }
});

test('weekly, monthly, yearly and custom reports agree with the receipt totals', () => {
    const expenses = [purchase, hospital];
    assert.deepEqual(periodRange('Week', '2024-03-03'), { start: '2024-02-26', end: '2024-03-03' });
    assert.equal(shiftPeriod('Month', '2024-03-31', -1), '2024-02-01');
    assert.equal(spendingReport(expenses, periodRange('Month', '2024-02-10')).total, 12999);
    const year = spendingReport(expenses, periodRange('Year', '2024-02-10'));
    assert.equal(year.buckets.length, 12);
    assert.equal(year.buckets[1].amount, 12999);
    assert.equal(year.buckets[2].amount, 15000);
    const range = spendingReport(expenses, { start: '2024-02-29', end: '2024-03-01' });
    assert.equal(range.total, 27999);
    assert.equal(range.breakdown.Medicines, 12999);
    assert.equal(range.breakdown.Scan, 15000);
    assert.equal(range.rows.length, 2);
});

test('tablets support half units; capsules require whole units', () => {
    assert.equal(validQuantity(0.5, 'Tablet'), true);
    assert.equal(validQuantity(1.5, 'Tablet'), true);
    assert.equal(validQuantity(0.25, 'Tablet'), false);
    assert.equal(validQuantity(1, 'Capsule'), true);
    assert.equal(validQuantity(0.5, 'Capsule'), false);
    assert.equal(validQuantity(0.25, 'mL'), true);
});

test('cabinet stock handles half doses, undo, backdated receipts and restocks after running out', () => {
    const state = originalWorkspace();
    const record = (date, packets) => ({
        ...purchase,
        date,
        items: [{ medicineId: 'medrol', packets, perPacket: 1 }],
    });
    state.expenses = [record('2026-12-14', 2), record('2026-12-16', 12)];
    state.doses['2026-12-13'] = { 'original/medrol/morning': '08:00' };
    state.doses['2026-12-14'] = { 'original/medrol-taper/afternoon': '14:00' };
    assert.equal(remainingUnits(state, '2026-12-14').get('medrol'), 1.5);
    state.doses['2026-12-14']['original/medrol/morning'] = '08:00';
    assert.equal(remainingUnits(state, '2026-12-14').get('medrol'), 0.5);
    delete state.doses['2026-12-14']['original/medrol/morning'];
    assert.equal(remainingUnits(state, '2026-12-14').get('medrol'), 1.5);
    state.expenses.shift();
    assert.equal(remainingUnits(state, '2026-12-14').get('medrol'), 0);
    assert.equal(remainingUnits(state, '2026-12-16').get('medrol'), 12);
});

test('a counted stock balance survives backup and follows later purchases, dose marks and undo', () => {
    const day = '2026-12-14';
    const nextDay = '2026-12-15';
    let state = originalWorkspace();
    state.expenses = [
        { ...purchase, date: day, items: [{ medicineId: 'medrol', packets: 1, perPacket: 10 }] },
    ];
    state.doses[day] = { 'original/medrol/morning': '08:00' };
    state = adjustStock(state, 'medrol', 2.5, day);
    const stock = (through = day) => remainingUnits(state, through).get('medrol') || 0;
    assert.equal(stock(), 2.5);
    delete state.doses[day]['original/medrol/morning'];
    assert.equal(stock(), 3.5);
    state.expenses[0].items[0].packets = 2;
    assert.equal(stock(), 13.5);
    state = adjustStock(state, 'medrol', 0, day);
    assert.equal(state.stockAdjustments.length, 1);
    state = adjustStock(state, 'medrol', 4, nextDay);
    state.doses[nextDay] = { 'original/medrol/morning': '08:00' };
    state = readBackup(JSON.parse(JSON.stringify(state)));
    assert.equal(stock(), 0);
    assert.equal(stock(nextDay), 3);
    assert.throws(() => adjustStock(state, 'medrol', -1, day));
    assert.throws(() =>
        readBackup({ ...state, stockAdjustments: [{ date: day, medicineId: 'missing', opening: 1 }] }),
    );
    delete state.stockAdjustments;
    assert.deepEqual(readBackup(state).stockAdjustments, []);
});

test('custom side effects survive backup and older workspaces receive an empty catalog', () => {
    const state = emptyWorkspace();
    delete state.customEffects;
    assert.deepEqual(readBackup(state).customEffects, []);
    state.customEffects = ['Evening symptoms'];
    assert.deepEqual(readBackup(JSON.parse(JSON.stringify(state))).customEffects, state.customEffects);
    state.customEffects = [42];
    assert.throws(() => readBackup(state));
});
