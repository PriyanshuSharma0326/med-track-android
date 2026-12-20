import { localDate, daysBetween } from './dates.js';

export const slots = ['morning', 'afternoon', 'evening'];
export const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const forms = ['Tablet', 'Capsule', 'Sachet', 'Drop', 'mL', 'Puff', 'Unit'];
export const colors = [
    'sage',
    'peach',
    'lilac',
    'sky',
    'rose',
    'marigold',
    'teal',
    'indigo',
    'cocoa',
    'slate',
];
export const uid = () => crypto.randomUUID();

export function medicineLabel({ name, strength }) {
    const dose = strength?.trim().replace(/(\d)\s+(?=(?:mg|g|mcg|[µμ]g|iu|ml|mmol|meq)\b|%)/gi, '$1');
    if (!dose) return name;

    return `${name.trim()} (${dose})`;
}

export function sortMedicines(medicines) {
    return [...medicines].sort((a, b) =>
        medicineLabel(a).localeCompare(medicineLabel(b), undefined, { sensitivity: 'base' }),
    );
}

export function doseStep(form) {
    if (form === 'Tablet') return 0.5;
    if (form === 'Capsule') return 1;
    return 'any';
}

export function validQuantity(quantity, form) {
    const step = doseStep(form);
    return (
        Number.isFinite(quantity) && quantity >= 0 && (step === 'any' || Number.isInteger(quantity / step))
    );
}

export function scheduleFor(state, date) {
    const doses = [];
    const medicines = new Map(state.medicines.map((medicine) => [medicine.id, medicine]));
    for (const plan of state.plans) {
        if (date < plan.start || date > plan.end) continue;
        for (const item of plan.items) {
            if ((item.start && date < item.start) || (item.end && date > item.end)) continue;
            if (item.weekday !== null && localDate(date).getDay() !== item.weekday) continue;
            const medicine = medicines.get(item.medicineId);
            for (const slot of slots) {
                if (!item.amounts[slot]) continue;
                const key = [plan.id, item.id, slot].join('/');
                doses.push({
                    key,
                    plan,
                    item,
                    slot,
                    medicine,
                    quantity: item.amounts[slot],
                    validDose: validQuantity(item.amounts[slot], medicine.form),
                    note: item.notes[slot] || '',
                    taken: state.doses[date]?.[key] || '',
                });
            }
        }
    }
    return doses.sort((a, b) =>
        medicineLabel(a.medicine).localeCompare(medicineLabel(b.medicine), undefined, {
            sensitivity: 'base',
        }),
    );
}

export function quantityLabel(amount, form) {
    const unit = form === 'mL' ? form : form.toLowerCase();
    return amount + ' ' + unit + ((amount === 0 || amount > 1) && form !== 'mL' ? 's' : '');
}

export function changesRecordedDoses(state, replacement) {
    const previous = state.plans.find((plan) => plan.id === replacement.id);
    if (!previous) return false;
    for (const [date, marks] of Object.entries(state.doses)) {
        const keys = Object.keys(marks).filter((key) => key.startsWith(previous.id + '/'));
        if (!keys.length) continue;
        const before = scheduleFor({ ...state, plans: [previous] }, date);
        const after = scheduleFor({ ...state, plans: [replacement] }, date);
        if (
            keys.some((key) => {
                const original = before.find((row) => row.key === key);
                const updated = after.find((row) => row.key === key);
                return (
                    original &&
                    (!updated ||
                        original.medicine.id !== updated.medicine.id ||
                        original.quantity !== updated.quantity)
                );
            })
        )
            return true;
    }
    return false;
}

export function courseDays(plan) {
    return daysBetween(plan.start, plan.end) + 1;
}

export function newItem(medicineId) {
    return {
        id: uid(),
        medicineId,
        amounts: { morning: 1, afternoon: 0, evening: 0 },
        notes: {},
        weekday: null,
        start: '',
        end: '',
    };
}
