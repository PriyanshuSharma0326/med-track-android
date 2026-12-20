import DateField from './date-field';
import { useState } from 'react';
import { Bell, ChevronDown, Plus, Trash2 } from 'lucide-react';
import { useTracker } from '../context/tracker-context';
import { dateKey, daysBetween, offsetDay, validDate } from '../lib/dates';
import {
    changesRecordedDoses,
    doseStep,
    medicineLabel,
    validQuantity,
    newItem,
    slots,
    sortMedicines,
    uid,
    weekdays,
} from '../lib/tracker';
import { Modal } from './ui';

import Dropdown from './dropdown';
import EditorFooter, { useDeleteEntry } from './editor-footer';
import TimeField from './time-field';
import MedicineForm, { Field } from './medicine-form';
import ProfileEditor from './profile';
import { PrescriptionDetails, VisitDetails } from './care-details';

function useSave(collection) {
    const { close, update, toast } = useTracker();
    return (entity, message) => {
        if (
            update((s) => {
                const list = s[collection];
                const next = list.some((x) => x.id === entity.id)
                    ? list.map((x) => (x.id === entity.id ? entity : x))
                    : [...list, entity];
                return { ...s, [collection]: next };
            })
        ) {
            toast(message);
            close();
        }
    };
}

function MedicineEditor({ entity }) {
    const { close } = useTracker();
    const save = useSave('medicines');
    return (
        <Modal title={entity ? 'Edit medicine' : 'Add medicine'} close={close}>
            <MedicineForm entity={entity} close={close} onSave={(m) => save(m, 'Medicine saved.')} />
        </Modal>
    );
}

function VisitEditor({ entity }) {
    const { date, close } = useTracker();
    const save = useSave('visits');
    const deletion = useDeleteEntry(entity, 'visits', 'visit', close);
    const [visit, setVisit] = useState(
        () => entity || { id: uid(), title: '', doctor: '', date, time: '', lead: 1, done: false },
    );
    const field = (key) => ({
        value: visit[key],
        onChange: (e) => setVisit({ ...visit, [key]: e.target.value }),
    });
    return (
        <Modal title={entity ? 'Edit follow-up visit' : 'Add follow-up visit'} close={close}>
            <form
                className="form"
                onSubmit={(e) => {
                    e.preventDefault();
                    if (deletion?.confirming) return;
                    save({ ...visit, title: visit.title.trim() }, 'Follow-up visit saved.');
                }}
            >
                <Field label="Visit title">
                    <input
                        required
                        pattern=".*\S.*"
                        {...field('title')}
                        placeholder="e.g. Follow-up appointment"
                    />
                </Field>
                <Field label="Doctor or clinic">
                    <input {...field('doctor')} />
                </Field>
                <div className="grid grid-cols-2 gap-3 form-grid">
                    <Field label="Visit date">
                        <DateField
                            required
                            max="9999-12-31"
                            value={visit.date}
                            onChange={(date) => setVisit({ ...visit, date })}
                        />
                    </Field>
                    <Field label="Time (optional)">
                        <TimeField
                            value={visit.time}
                            clearable
                            onChange={(time) => setVisit({ ...visit, time })}
                        />
                    </Field>
                </div>
                <Field label="Remind me">
                    <Dropdown
                        value={visit.lead}
                        onChange={(lead) => setVisit({ ...visit, lead })}
                        options={[0, 1, 2, 7].map((n) => ({
                            value: n,
                            label: n ? n + (n === 1 ? ' day' : ' days') + ' before' : 'On the visit day',
                        }))}
                    />
                </Field>
                <p className="flex gap-[9px] text-[12px] bg-subtle rounded-lg p-3 form-hint">
                    <Bell size={16} />
                    MedTrack reminds you while open. Import the visit’s calendar file for a reminder while the
                    app is closed.
                </p>
                <EditorFooter deletion={deletion} close={close} label="Save visit" />
            </form>
        </Modal>
    );
}

function ItemEditor({ item, medicines, change, remove, plan }) {
    const medicine = medicines.find((m) => m.id === item.medicineId);
    return (
        <div className="grid gap-2.5 p-[15px] border border-line bg-subtle rounded-[11px] item-editor">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2 [&_.dropdown-trigger]:h-10">
                <Field label="Medicine">
                    <Dropdown
                        value={item.medicineId}
                        onChange={(medicineId) => change({ medicineId })}
                        options={sortMedicines(medicines).map((m) => ({
                            value: m.id,
                            label: medicineLabel(m),
                        }))}
                        placeholder="Select medicine"
                    />
                </Field>
                <button
                    className="icon-button size-10"
                    aria-label="Remove medicine from prescription"
                    type="button"
                    onClick={remove}
                >
                    <Trash2 size={16} />
                </button>
            </div>
            <div className="grid grid-cols-2 gap-3 grid-cols-3">
                {slots.map((slot) => (
                    <Field key={slot} label={slot}>
                        <input
                            type="number"
                            aria-label={slot + ' quantity in ' + (medicine?.form || 'units')}
                            min="0"
                            step={doseStep(medicine?.form)}
                            placeholder="0"
                            value={item.amounts[slot] || ''}
                            onChange={(e) =>
                                change({ amounts: { ...item.amounts, [slot]: Number(e.target.value) } })
                            }
                        />
                    </Field>
                ))}
            </div>
            <small>
                Quantity per dose in {(medicine?.form || 'unit').toLowerCase()}
                {medicine?.form === 'mL' ? '' : 's'}.{' '}
                {medicine?.form === 'Capsule'
                    ? 'Use whole capsules.'
                    : medicine?.form === 'Tablet'
                      ? 'Use whole or half tablets.'
                      : 'Leave unused times blank.'}
            </small>
            <details>
                <summary>
                    Timing, instructions and medicine dates <ChevronDown size={14} />
                </summary>
                <div className="form">
                    <Field label="Frequency">
                        <Dropdown
                            value={item.weekday}
                            onChange={(weekday) => change({ weekday })}
                            options={[
                                { value: null, label: 'Every day' },
                                ...weekdays.map((day, index) => ({ value: index, label: 'Every ' + day })),
                            ]}
                        />
                    </Field>
                    <div className="grid grid-cols-2 gap-3 form-grid">
                        {['start', 'end'].map((key) => (
                            <Field label={'Medicine ' + key + ' (optional)'} key={key}>
                                <DateField
                                    min={plan.start}
                                    max={plan.end}
                                    value={item[key]}
                                    clearable
                                    onChange={(day) => change({ [key]: day })}
                                />
                            </Field>
                        ))}
                    </div>
                    {slots
                        .filter((slot) => item.amounts[slot])
                        .map((slot) => (
                            <Field key={slot} label={slot + ' instructions'}>
                                <input
                                    value={item.notes[slot] || ''}
                                    onChange={(e) =>
                                        change({ notes: { ...item.notes, [slot]: e.target.value } })
                                    }
                                />
                            </Field>
                        ))}
                </div>
            </details>
        </div>
    );
}

function PlanEditor({ entity }) {
    const { state, date, close, update } = useTracker();
    const save = useSave('plans');
    const deletion = useDeleteEntry(entity, 'plans', 'prescription', close);
    const today = dateKey();
    const start = date > today ? today : date;
    const [plan, setPlan] = useState(
        () => entity || { id: uid(), name: '', doctor: '', start, end: start, items: [newItem('')] },
    );
    const [adding, setAdding] = useState(false);
    const [error, setError] = useState('');
    const patch = (changes) => setPlan((current) => ({ ...current, ...changes }));
    function submit(e) {
        e.preventDefault();
        if (deletion?.confirming) return;
        if (plan.start > dateKey()) return setError('Choose today or an earlier prescription start date.');
        if (!plan.items.length || plan.items.some((item) => !slots.some((slot) => item.amounts[slot] > 0))) {
            setError('Add a medicine and at least one positive dose quantity for each medicine.');
            return;
        }
        if (
            plan.items.some(
                (item) =>
                    (item.start || plan.start) < plan.start ||
                    (item.end || plan.end) > plan.end ||
                    (item.end || plan.end) < (item.start || plan.start),
            )
        ) {
            setError('Each medicine’s dates must be within the prescription and in chronological order.');
            return;
        }
        for (const item of plan.items) {
            const medicine = state.medicines.find((m) => m.id === item.medicineId);
            if (!medicine || Object.values(item.amounts).some((n) => !validQuantity(n, medicine.form))) {
                setError('Select a medicine for each entry. Use whole capsules and half or whole tablets.');
                return;
            }
        }
        if (changesRecordedDoses(state, plan)) {
            setError(
                'This change affects a dose already marked taken. Keep its original dates and quantity, and add a dated medicine entry for the new schedule.',
            );
            return;
        }
        save({ ...plan, name: plan.name.trim() }, 'Prescription saved.');
    }

    return (
        <Modal
            wide
            title={adding ? 'Add medicine to cabinet' : entity ? 'Edit prescription' : 'New prescription'}
            close={close}
        >
            {adding ? (
                <MedicineForm
                    close={() => setAdding(false)}
                    onSave={(m) => {
                        if (update((s) => ({ ...s, medicines: [...s.medicines, m] }))) {
                            const blank = plan.items.find((item) => !item.medicineId);
                            patch({
                                items: blank
                                    ? plan.items.map((item) =>
                                          item === blank ? { ...item, medicineId: m.id } : item,
                                      )
                                    : [...plan.items, newItem(m.id)],
                            });
                            setAdding(false);
                        }
                    }}
                />
            ) : (
                <form className="form" onSubmit={submit}>
                    <Field label="Prescription name">
                        <input
                            required
                            pattern=".*\S.*"
                            value={plan.name}
                            onChange={(e) => patch({ name: e.target.value })}
                            placeholder="e.g. Follow-up care plan"
                        />
                    </Field>
                    <Field label="Prescriber (optional)">
                        <input value={plan.doctor} onChange={(e) => patch({ doctor: e.target.value })} />
                    </Field>
                    <div className="grid grid-cols-2 gap-3 form-grid dates">
                        <Field label="Start date">
                            <DateField
                                required
                                max={today}
                                value={plan.start}
                                onChange={(start) => {
                                    patch({ start, end: start > plan.end ? start : plan.end });
                                }}
                            />
                        </Field>
                        <Field label="End date">
                            <DateField
                                required
                                min={plan.start}
                                max="9999-12-31"
                                value={plan.end}
                                onChange={(end) => patch({ end })}
                            />
                        </Field>
                        <Field label="Days">
                            <input
                                type="number"
                                min="1"
                                required
                                value={
                                    validDate(plan.end) && validDate(plan.start)
                                        ? daysBetween(plan.start, plan.end) + 1
                                        : ''
                                }
                                onChange={(e) => {
                                    const value = Number(e.target.value);
                                    const end =
                                        value > 0 && Number.isInteger(value) && validDate(plan.start)
                                            ? offsetDay(plan.start, value - 1)
                                            : '';
                                    patch({ end: validDate(end) ? end : '' });
                                }}
                            />
                        </Field>
                    </div>
                    <div className="flex items-center gap-2 justify-between row">
                        <h3>Medicines</h3>
                        <button type="button" className="text-button" onClick={() => setAdding(true)}>
                            <Plus size={14} />
                            New cabinet medicine
                        </button>
                    </div>
                    {plan.items.map((item) => (
                        <ItemEditor
                            key={item.id}
                            item={item}
                            medicines={state.medicines}
                            plan={plan}
                            change={(changes) =>
                                patch({
                                    items: plan.items.map((row) =>
                                        row.id === item.id ? { ...row, ...changes } : row,
                                    ),
                                })
                            }
                            remove={() => patch({ items: plan.items.filter((row) => row.id !== item.id) })}
                        />
                    ))}
                    <button
                        className="secondary"
                        type="button"
                        onClick={() => patch({ items: [...plan.items, newItem('')] })}
                    >
                        <Plus size={15} />
                        Add medicine from cabinet
                    </button>
                    {error && (
                        <p className="text-[#aa3535]" role="alert">
                            {error}
                        </p>
                    )}
                    <EditorFooter deletion={deletion} close={close} label="Save prescription" />
                </form>
            )}
        </Modal>
    );
}

export default function Editors() {
    const { dialog } = useTracker();
    if (dialog?.type === 'view-plan') return <PrescriptionDetails plan={dialog.entity} />;
    if (dialog?.type === 'view-visit') return <VisitDetails visit={dialog.entity} />;
    if (dialog?.type === 'profile') return <ProfileEditor welcome={dialog.welcome} />;
    if (dialog?.type === 'medicine') return <MedicineEditor entity={dialog.entity} />;
    if (dialog?.type === 'plan') return <PlanEditor entity={dialog.entity} />;
    if (dialog?.type === 'visit') return <VisitEditor entity={dialog.entity} />;
    return null;
}
