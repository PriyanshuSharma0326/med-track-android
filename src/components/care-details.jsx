import { useTracker } from '../context/tracker-context';
import { dateKey, formatDate, formatTime } from '../lib/dates';
import { medicineLabel, quantityLabel, slots, weekdays } from '../lib/tracker';
import { DoseInstruction, MedicineIcon, Modal } from './ui';

export function PrescriptionDetails({ plan }) {
    const { state, close } = useTracker();
    const medicines = new Map(state.medicines.map((medicine) => [medicine.id, medicine]));
    return (
        <Modal title="Prescription details" close={close} wide>
            <div className="mt-5 grid gap-4 wrap-anywhere">
                <div>
                    <h3>{plan.name}</h3>
                    {plan.doctor && <p>Prescribed by {plan.doctor}</p>}
                    <p>
                        {formatDate(plan.start)} – {formatDate(plan.end)}
                    </p>
                </div>
                <ul className="grid gap-3" aria-label="Prescribed medicines">
                    {[...plan.items]
                        .sort((a, b) =>
                            medicineLabel(medicines.get(a.medicineId)).localeCompare(
                                medicineLabel(medicines.get(b.medicineId)),
                                undefined,
                                { sensitivity: 'base' },
                            ),
                        )
                        .map((item) => {
                            const medicine = medicines.get(item.medicineId);
                            return (
                                <li key={item.id} className="rounded-xl border border-line p-3">
                                    <div className="flex items-center gap-3">
                                        <MedicineIcon color={medicine.color} form={medicine.form} />
                                        <div>
                                            <h3>{medicineLabel(medicine)}</h3>
                                            <p>{medicine.form}</p>
                                        </div>
                                    </div>
                                    <p className="mt-2 text-sm">
                                        {item.weekday == null
                                            ? 'Every day'
                                            : 'Every ' + weekdays[item.weekday]}
                                        {(item.start || item.end) &&
                                            ` · ${formatDate(item.start || plan.start)} – ${formatDate(item.end || plan.end)}`}
                                    </p>
                                    <dl className="mt-2 grid gap-1">
                                        {slots
                                            .filter((slot) => item.amounts[slot] > 0)
                                            .map((slot) => (
                                                <div key={slot} className="grid grid-cols-[5rem_1fr] gap-2">
                                                    <dt className="capitalize text-muted">{slot}</dt>
                                                    <dd>
                                                        {quantityLabel(item.amounts[slot], medicine.form)}
                                                        <DoseInstruction note={item.notes[slot]} />
                                                    </dd>
                                                </div>
                                            ))}
                                    </dl>
                                </li>
                            );
                        })}
                </ul>
            </div>
        </Modal>
    );
}

export function VisitDetails({ visit }) {
    const { close } = useTracker();
    const details = [
        ['Doctor or clinic', visit.doctor || 'Unspecified'],
        ['Date and time', formatDate(visit.date) + ' · ' + (visit.time ? formatTime(visit.time) : 'All day')],
        [
            'Reminder',
            visit.lead
                ? visit.lead + (visit.lead === 1 ? ' day before' : ' days before')
                : 'On the visit day',
        ],
        ['Status', visit.done ? 'Completed' : visit.date < dateKey() ? 'Past visit' : 'Upcoming'],
    ];
    return (
        <Modal title="Follow-up visit details" close={close}>
            <h3 className="mt-5 wrap-anywhere">{visit.title}</h3>
            <dl className="mt-3 divide-y divide-line">
                {details.map(([label, value]) => (
                    <div key={label} className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-2">
                        <dt className="text-muted">{label}</dt>
                        <dd className="wrap-anywhere font-medium">{value}</dd>
                    </div>
                ))}
            </dl>
        </Modal>
    );
}
