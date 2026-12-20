import writeExcelFile from 'write-excel-file/browser';
import { dateKey, formatTime, offsetDay } from './dates.js';
import { expenseCategory } from './expenses.js';
import { medicineLabel, scheduleFor, weekdays } from './tracker.js';
import { isNativePlatform, saveAndShareBlob } from './native.js';

async function saveWorkbook(sheets, filename) {
    if (isNativePlatform()) {
        const blob = await writeExcelFile(sheets).toBlob();
        await saveAndShareBlob(blob, filename);
        return;
    }
    return writeExcelFile(sheets).toFile(filename);
}

function sheet(name, columns, rows) {
    const headings = columns.map(([value]) => ({
        value,
        fontWeight: 'bold',
        backgroundColor: '#215446',
        textColor: '#FFFFFF',
    }));
    return {
        sheet: name,
        columns: columns.map(([, width]) => ({ width })),
        data: [headings, ...rows],
        stickyRowsCount: 1,
    };
}

function calendarDay(day) {
    // Excel's date system begins in 1900. Keep earlier calendar dates readable.
    return day < '1900-01-01' ? day : { value: new Date(day + 'T00:00:00Z'), format: 'yyyy-mm-dd' };
}

const rupees = (paise) => ({ value: paise / 100, format: '#,##0.00' });

export function downloadCareSummary(state, from, to, scales) {
    const days = [];
    const medicineRows = [];
    const today = dateKey();
    let scheduled = 0;
    let taken = 0;
    for (let day = from; day <= to; day = offsetDay(day, 1)) {
        const doses = scheduleFor(state, day);
        const log = state.logs[day];
        for (const { medicine, slot, quantity, note, taken, plan, item } of doses) {
            medicineRows.push([
                calendarDay(day),
                medicineLabel(medicine),
                medicine.form,
                quantity,
                slot[0].toUpperCase() + slot.slice(1),
                formatTime(state.reminders[slot]),
                taken ? 'Taken' : day > today ? 'Scheduled' : 'Not marked taken',
                taken || null,
                note || null,
                plan.name,
                plan.doctor || null,
                item.weekday === null ? 'Every day' : 'Every ' + weekdays[item.weekday],
                calendarDay(item.start || plan.start),
                calendarDay(item.end || plan.end),
                calendarDay(plan.start),
                calendarDay(plan.end),
            ]);
        }
        if (doses.length || log) {
            const count = doses.filter((dose) => dose.taken).length;
            scheduled += doses.length;
            taken += count;
            const scores = Object.entries(scales).flatMap(([field, labels]) => {
                const score = log?.[field];
                return score ? [score, labels[score - 1]] : [null, null];
            });
            days.push([
                calendarDay(day),
                doses.length,
                count,
                Boolean(log),
                ...scores,
                log?.effects.join(', ') || null,
                log?.note || null,
            ]);
        }
        if (day === to) break;
    }
    const summary = sheet(
        'Care summary',
        [
            ['From', 15],
            ['Through', 15],
            ['Scheduled doses', 20],
            ['Doses taken', 16],
        ],
        [[calendarDay(from), calendarDay(to), scheduled, taken]],
    );
    const scoreColumns = Object.keys(scales).flatMap((field) => {
        const label = field[0].toUpperCase() + field.slice(1);
        return [
            [label + ' (1–5)', 16],
            [label + ' description', 22],
        ];
    });
    const daily = sheet(
        'Daily log',
        [
            ['Date', 15],
            ['Scheduled doses', 20],
            ['Doses taken', 16],
            ['Check-in saved', 18],
            ...scoreColumns,
            ['Side effects', 48],
            ['Notes', 55],
        ],
        days,
    );
    const medicineLog = sheet(
        'Medicine log',
        [
            ['Date', 15],
            ['Medicine (strength)', 32],
            ['Form', 15],
            ['Dose quantity', 16],
            ['Time of day', 16],
            ['Reminder time', 16],
            ['Dose status', 22],
            ['Logged time', 20],
            ['Instructions', 42],
            ['Prescription', 32],
            ['Prescriber', 26],
            ['Frequency', 20],
            ['Medicine start', 18],
            ['Medicine end', 18],
            ['Prescription start', 20],
            ['Prescription end', 20],
        ],
        medicineRows,
    );
    return saveWorkbook([medicineLog, daily, summary], `medtrack-summary-${from}-to-${to}.xlsx`);
}

export function downloadExpenseLog(report, range, medicines) {
    const expenses = [];
    for (const [index, expense] of report.rows.entries()) {
        const receipt = index + 1;
        const receiptFields = [
            receipt,
            calendarDay(expense.date),
            expense.kind === 'medicine' ? 'Medicine purchase' : 'Hospital',
            expenseCategory(expense),
            expense.note,
        ];
        if (!expense.items.length) expenses.push([...receiptFields, rupees(expense.amount)]);
        for (const [line, item] of expense.items.entries()) {
            const medicine = medicines.get(item.medicineId);
            expenses.push([
                ...receiptFields,
                line === 0 ? rupees(expense.amount) : null,
                medicineLabel(medicine),
                medicine.form,
                item.packets,
                item.perPacket,
                item.packets * item.perPacket,
            ]);
        }
    }
    const summary = sheet(
        'Spending summary',
        [
            ['From', 15],
            ['Through', 15],
            ['Expenses', 14],
            ['Total (INR)', 20],
        ],
        [[calendarDay(range.start), calendarDay(range.end), report.rows.length, rupees(report.total)]],
    );
    const log = sheet(
        'Expenses',
        [
            ['Receipt #', 14],
            ['Date', 15],
            ['Expense type', 22],
            ['Category', 20],
            ['Notes', 55],
            ['Receipt total (INR)', 23],
            ['Medicine', 35],
            ['Form', 14],
            ['Packets', 14],
            ['Units per packet', 20],
            ['Total units', 16],
        ],
        expenses,
    );
    const categories = sheet(
        'By category',
        [
            ['Category', 20],
            ['Total (INR)', 20],
        ],
        Object.entries(report.breakdown).map(([category, amount]) => [category, rupees(amount)]),
    );
    return saveWorkbook(
        [log, categories, summary],
        `medtrack-expenses-${range.start}-to-${range.end}.xlsx`,
    );
}
