import { dateKey, daysBetween, formatDate, localDate, offsetDay, validDate } from './dates.js';
import { scheduleFor, validQuantity } from './tracker.js';

export const hospitalTypes = ['Visit', 'Test', 'Scan', 'Miscellaneous'];
export const categories = ['Medicines', ...hospitalTypes];
const wholeRupees = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
});
const exactRupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });
export const money = (paise) => (paise % 100 ? exactRupees : wholeRupees).format(paise / 100);

export function expenseCategory(expense) {
    return expense.kind === 'medicine' ? 'Medicines' : expense.subtype;
}

export function validExpense(expense, medicineIds) {
    if (
        !expense ||
        !validDate(expense.date) ||
        !Number.isSafeInteger(expense.amount) ||
        expense.amount <= 0 ||
        typeof expense.note !== 'string' ||
        !Array.isArray(expense.items)
    )
        return false;
    if (expense.kind === 'hospital')
        return hospitalTypes.includes(expense.subtype) && expense.items.length === 0;
    if (expense.kind !== 'medicine' || expense.subtype !== '' || !expense.items.length) return false;
    return expense.items.every(
        (item) =>
            item &&
            medicineIds.has(item.medicineId) &&
            Number.isSafeInteger(item.packets) &&
            item.packets > 0 &&
            Number.isSafeInteger(item.perPacket) &&
            item.perPacket > 0 &&
            Number.isSafeInteger(item.packets * item.perPacket),
    );
}

export function purchasedUnits(expenses) {
    const counts = new Map();
    for (const expense of expenses) {
        for (const item of expense.items) {
            counts.set(item.medicineId, (counts.get(item.medicineId) || 0) + item.packets * item.perPacket);
        }
    }
    return counts;
}

export function remainingUnits(state, through = dateKey()) {
    const receipts = new Map();
    for (const expense of state.expenses) {
        if (expense.kind !== 'medicine' || expense.date > through) continue;
        if (!receipts.has(expense.date)) receipts.set(expense.date, []);
        receipts.get(expense.date).push(expense);
    }
    const loggedDays = Object.keys(state.doses).filter((day) => day <= through);
    const adjustments = new Map();
    for (const entry of state.stockAdjustments || []) {
        if (entry.date > through) continue;
        if (!adjustments.has(entry.date)) adjustments.set(entry.date, []);
        adjustments.get(entry.date).push(entry);
    }
    const days = [...new Set([...receipts.keys(), ...loggedDays, ...adjustments.keys()])].sort();
    const counts = new Map();
    for (const day of days) {
        const resets = adjustments.get(day) || [];
        for (const { medicineId, opening } of resets) counts.set(medicineId, opening);
        for (const [id, units] of purchasedUnits(receipts.get(day) || [])) {
            counts.set(id, (counts.get(id) || 0) + units);
        }
        for (const { medicineId } of resets) counts.set(medicineId, Math.max(0, counts.get(medicineId)));
        if (!state.doses[day]) continue;
        for (const dose of scheduleFor(state, day)) {
            if (!dose.taken) continue;
            const id = dose.medicine.id;
            const remaining = (counts.get(id) || 0) - dose.quantity;
            counts.set(id, Math.max(0, Number(remaining.toPrecision(15))));
        }
    }
    return counts;
}

export function adjustStock(state, medicineId, quantity, date = dateKey()) {
    const medicine = state.medicines.find((m) => m.id === medicineId);
    if (!medicine || !validQuantity(quantity, medicine.form) || quantity > Number.MAX_SAFE_INTEGER)
        throw new Error('Invalid stock count');
    const purchases = purchasedUnits(state.expenses.filter((e) => e.date === date)).get(medicineId) || 0;
    const taken = scheduleFor(state, date)
        .filter((row) => row.taken && row.medicine.id === medicineId)
        .reduce((sum, row) => sum + row.quantity, 0);
    // Reconstruct the opening balance so subsequent same-day purchases and dose edits still count.
    const opening = quantity + taken - purchases;
    const others = (state.stockAdjustments || []).filter(
        (a) => a.date !== date || a.medicineId !== medicineId,
    );
    return { ...state, stockAdjustments: [...others, { medicineId, date, opening }] };
}

export function periodRange(period, anchor) {
    const date = localDate(anchor);
    if (period === 'Week') {
        const start = offsetDay(anchor, -((date.getDay() + 6) % 7));
        return { start, end: offsetDay(start, 6) };
    }
    if (period === 'Year')
        return { start: anchor.slice(0, 4) + '-01-01', end: anchor.slice(0, 4) + '-12-31' };
    date.setMonth(date.getMonth() + 1, 0);
    return { start: anchor.slice(0, 7) + '-01', end: dateKey(date) };
}

export function shiftPeriod(period, anchor, direction) {
    if (period === 'Week') return offsetDay(anchor, 7 * direction);
    const date = localDate(anchor);
    date.setDate(1);
    if (period === 'Year') date.setFullYear(date.getFullYear() + direction);
    else date.setMonth(date.getMonth() + direction);
    return dateKey(date);
}

export function spendingReport(expenses, range) {
    const { start, end } = range;
    const span = daysBetween(start, end) + 1;
    const monthly = span > 62;
    const years = Number(end.slice(0, 4)) - Number(start.slice(0, 4));
    const yearStep = Math.ceil((years + 1) / 20);
    const buckets = [];
    const rows = expenses
        .filter((e) => e.date >= start && e.date <= end)
        .sort((a, b) => b.date.localeCompare(a.date));
    const breakdown = Object.fromEntries(categories.map((category) => [category, 0]));
    let total = 0;
    let cursor = start;
    let index = rows.length - 1;
    while (cursor <= end) {
        let last = cursor;
        let label = formatDate(cursor, { day: 'numeric', month: 'short' });
        if (years >= 2) {
            const year = Number(cursor.slice(0, 4));
            last = String(Math.min(9999, year + yearStep - 1)).padStart(4, '0') + '-12-31';
            label =
                yearStep === 1
                    ? String(year)
                    : year + '–' + Math.min(year + yearStep - 1, Number(end.slice(0, 4)));
        } else if (monthly) {
            last = periodRange('Month', cursor).end;
            label = formatDate(cursor, { month: 'short', ...(years ? { year: '2-digit' } : {}) });
        } else if (span > 31) {
            last = offsetDay(cursor, 6);
        }
        if (last > end) last = end;
        let amount = 0;
        while (index >= 0 && rows[index].date <= last) {
            const expense = rows[index--];
            amount += expense.amount;
            breakdown[expenseCategory(expense)] += expense.amount;
        }
        total += amount;
        buckets.push({ start: cursor, end: last, label, amount });
        if (last === end) break;
        cursor = offsetDay(last, 1);
    }
    return { rows, total, breakdown, buckets };
}
