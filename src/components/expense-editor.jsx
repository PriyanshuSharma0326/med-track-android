import DateField from './date-field';
import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useTracker } from '../context/tracker-context';
import { hospitalTypes, validExpense } from '../lib/expenses';
import { dateKey } from '../lib/dates';
import { medicineLabel, quantityLabel, sortMedicines, uid } from '../lib/tracker';
import { Modal } from './ui';
import Dropdown from './dropdown';
import EditorFooter, { useDeleteEntry } from './editor-footer';
import MedicineForm, { Field } from './medicine-form';

const newLine = (medicineId) => ({ id: uid(), medicineId, packets: 1, perPacket: '' });

export default function ExpenseEditor({ entity, date, medicineId = '', close }) {
    const { state, update, toast } = useTracker();
    const today = dateKey();
    const [expense, setExpense] = useState(
        () => entity || { id: uid(), date: date > today ? today : date, kind: 'medicine', note: '' },
    );
    const [amount, setAmount] = useState(entity ? String(entity.amount / 100) : '');
    const [subtype, setSubtype] = useState(entity?.subtype || 'Visit');
    const [lines, setLines] = useState(() =>
        entity?.items.length ? entity.items.map((item) => ({ ...item, id: uid() })) : [newLine(medicineId)],
    );
    const [adding, setAdding] = useState(false);
    const [error, setError] = useState('');
    const deletion = useDeleteEntry(entity, 'expenses', 'expense', close);
    const isPurchase = expense.kind === 'medicine';
    const medicineOptions = sortMedicines(state.medicines).map((m) => ({
        value: m.id,
        label: medicineLabel(m),
    }));
    function patch(changes) {
        setExpense((previous) => ({ ...previous, ...changes }));
    }
    function changeLine(id, changes) {
        setLines((previous) => previous.map((line) => (line.id === id ? { ...line, ...changes } : line)));
    }

    function save(event) {
        event.preventDefault();
        if (deletion?.confirming) return;
        if (expense.date > dateKey()) return setError('Choose today or an earlier expense date.');
        const items = isPurchase
            ? lines.map((line) => ({
                  medicineId: line.medicineId,
                  packets: Number(line.packets),
                  perPacket: Number(line.perPacket),
              }))
            : [];
        const record = {
            ...expense,
            amount: Math.round(Number(amount) * 100),
            note: expense.note.trim(),
            subtype: isPurchase ? '' : subtype,
            items,
        };
        if (!validExpense(record, new Set(state.medicines.map((m) => m.id)))) {
            return setError(
                'Enter a valid date and total. Each purchase line needs a medicine, a packet count and units per packet.',
            );
        }
        if (
            update((s) => ({ ...s, expenses: [...s.expenses.filter((row) => row.id !== record.id), record] }))
        ) {
            toast('Expense saved.');
            close();
        }
    }

    return (
        <Modal
            wide
            title={adding ? 'Add medicine to cabinet' : entity ? 'Edit expense' : 'Add expense'}
            close={close}
        >
            {adding ? (
                <MedicineForm
                    close={() => setAdding(false)}
                    onSave={(m) => {
                        if (update((s) => ({ ...s, medicines: [...s.medicines, m] }))) {
                            const blank = lines.find((line) => !line.medicineId);
                            if (blank) changeLine(blank.id, { medicineId: m.id });
                            else setLines([...lines, newLine(m.id)]);
                            setAdding(false);
                        }
                    }}
                />
            ) : (
                <form className="form expense-form" onSubmit={save}>
                    <div className="grid grid-cols-2 gap-3 form-grid">
                        <Field label="Expense type">
                            <Dropdown
                                value={expense.kind}
                                options={[
                                    { value: 'medicine', label: 'Medicine purchase' },
                                    { value: 'hospital', label: 'Hospital' },
                                ]}
                                onChange={(kind) => patch({ kind })}
                            />
                        </Field>
                        <Field label="Expense date">
                            <DateField
                                min="0001-01-01"
                                max={today}
                                required
                                value={expense.date}
                                onChange={(date) => patch({ date })}
                            />
                        </Field>
                    </div>
                    {isPurchase ? (
                        <>
                            <div className="flex flex-wrap items-center justify-between gap-2 phone:flex-col phone:items-start">
                                <h3>Medicines purchased</h3>
                                <button
                                    type="button"
                                    className="text-button min-h-9 whitespace-nowrap"
                                    onClick={() => setAdding(true)}
                                >
                                    <Plus size={14} />
                                    New cabinet medicine
                                </button>
                            </div>
                            {lines.map((line, index) => {
                                const medicine = state.medicines.find((m) => m.id === line.medicineId);
                                return (
                                    <div
                                        key={line.id}
                                        className="grid gap-2.5 p-[15px] border border-line bg-subtle rounded-[11px] item-editor"
                                    >
                                        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2 [&_.dropdown-trigger]:h-10">
                                            <Field label="Medicine">
                                                <Dropdown
                                                    value={line.medicineId}
                                                    options={medicineOptions}
                                                    onChange={(medicineId) =>
                                                        changeLine(line.id, { medicineId })
                                                    }
                                                    placeholder={
                                                        medicineOptions.length
                                                            ? 'Select medicine'
                                                            : 'Add a cabinet medicine first'
                                                    }
                                                />
                                            </Field>
                                            <button
                                                type="button"
                                                className="icon-button size-10"
                                                aria-label={'Remove purchase line ' + (index + 1)}
                                                onClick={() =>
                                                    setLines(lines.filter((row) => row.id !== line.id))
                                                }
                                            >
                                                <Trash2 size={15} />
                                            </button>
                                        </div>
                                        <div className="grid grid-cols-2 gap-3 form-grid">
                                            <Field label="Packets bought">
                                                <input
                                                    type="number"
                                                    required
                                                    min="1"
                                                    step="1"
                                                    value={line.packets}
                                                    onChange={(e) =>
                                                        changeLine(line.id, { packets: e.target.value })
                                                    }
                                                />
                                            </Field>
                                            <Field label="Units per packet">
                                                <input
                                                    type="number"
                                                    required
                                                    min="1"
                                                    step="1"
                                                    value={line.perPacket}
                                                    onChange={(e) =>
                                                        changeLine(line.id, { perPacket: e.target.value })
                                                    }
                                                />
                                            </Field>
                                        </div>
                                        {medicine && line.perPacket > 0 && line.packets > 0 && (
                                            <small>
                                                {quantityLabel(line.packets * line.perPacket, medicine.form)}{' '}
                                                in this line
                                            </small>
                                        )}
                                    </div>
                                );
                            })}
                            <button
                                type="button"
                                className="secondary self-start"
                                onClick={() => setLines([...lines, newLine('')])}
                            >
                                <Plus size={15} />
                                Add purchase line
                            </button>
                        </>
                    ) : (
                        <Field label="Hospital category">
                            <Dropdown value={subtype} options={hospitalTypes} onChange={setSubtype} />
                        </Field>
                    )}
                    <div className="grid grid-cols-2 gap-3 form-grid">
                        <Field label="Total paid (₹)">
                            <input
                                type="number"
                                min="0.01"
                                step="0.01"
                                required
                                value={amount}
                                placeholder="0.00"
                                onChange={(e) => setAmount(e.target.value)}
                            />
                        </Field>
                        <Field label="Description (optional)">
                            <input
                                value={expense.note}
                                onChange={(e) => patch({ note: e.target.value })}
                                placeholder={isPurchase ? 'Pharmacy or receipt' : 'Clinic or service'}
                            />
                        </Field>
                    </div>
                    {error && (
                        <p role="alert" className="text-[#aa3535]">
                            {error}
                        </p>
                    )}
                    <EditorFooter deletion={deletion} close={close} label="Save expense" />
                </form>
            )}
        </Modal>
    );
}
