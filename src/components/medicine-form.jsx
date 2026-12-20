import { cloneElement, useId, useState } from 'react';
import { useTracker } from '../context/tracker-context';
import { colors, forms, uid, validQuantity } from '../lib/tracker';
import EditorFooter, { useDeleteEntry } from './editor-footer';
import Dropdown from './dropdown';

export function Field({ label, children }) {
    const id = useId();
    return (
        <div className="field">
            <label htmlFor={id}>{label}</label>
            {cloneElement(children, { id })}
        </div>
    );
}

export default function MedicineForm({ entity, onSave, close }) {
    const { state } = useTracker();
    const deletion = useDeleteEntry(entity, 'medicines', 'medicine', close);
    const [medicine, setMedicine] = useState(
        () => entity || { id: uid(), name: '', form: 'Tablet', color: 'sage' },
    );
    const parsed = entity?.strength?.match(/^([\d.]+)\s*(mg|g)$/i);
    const legacy = entity?.strength && !parsed;
    const [strength, setStrength] = useState(parsed?.[1] || '');
    const [unit, setUnit] = useState(legacy ? 'Original' : parsed?.[2].toLowerCase() || 'mg');
    const [error, setError] = useState('');
    const hasPurchases = state.expenses.some((e) => e.items.some((item) => item.medicineId === medicine.id));
    function submit(event) {
        event.preventDefault();
        if (deletion?.confirming) return;
        if (unit !== 'Original' && strength && !(Number(strength) > 0))
            return setError('Enter a positive strength.');
        if (
            entity &&
            entity.form !== medicine.form &&
            state.plans.some((p) =>
                p.items.some(
                    (item) =>
                        item.medicineId === medicine.id &&
                        Object.values(item.amounts).some((n) => !validQuantity(n, medicine.form)),
                ),
            )
        ) {
            return setError('This form conflicts with an existing prescription quantity.');
        }
        onSave({
            ...medicine,
            name: medicine.name.trim(),
            strength: unit === 'Original' ? entity.strength : strength ? strength + ' ' + unit : '',
        });
    }
    return (
        <form className="form" onSubmit={submit}>
            <Field label="Medicine name">
                <input
                    required
                    pattern=".*\S.*"
                    value={medicine.name}
                    onChange={(e) => setMedicine({ ...medicine, name: e.target.value })}
                    placeholder="Medicine name"
                />
            </Field>
            <div className="grid grid-cols-2 gap-3 form-grid">
                <Field label="Strength">
                    {unit === 'Original' ? (
                        <input readOnly value={entity.strength} />
                    ) : (
                        <input
                            type="number"
                            min="0"
                            step="any"
                            placeholder="e.g. 500"
                            value={strength}
                            onChange={(e) => setStrength(e.target.value)}
                        />
                    )}
                </Field>
                <Field label="Strength unit">
                    <Dropdown
                        value={unit}
                        options={legacy ? ['mg', 'g', 'Original'] : ['mg', 'g']}
                        onChange={setUnit}
                    />
                </Field>
            </div>
            <Field label="Form">
                <Dropdown
                    value={medicine.form}
                    options={forms}
                    disabled={hasPurchases}
                    onChange={(form) => setMedicine({ ...medicine, form })}
                />
            </Field>
            {hasPurchases && <small>The purchase history uses this medicine’s form.</small>}
            <fieldset>
                <legend>Label color</legend>
                <div className="flex flex-wrap gap-2 mt-2">
                    {colors.map((color) => (
                        <button
                            type="button"
                            key={color}
                            className={'swatch ' + color}
                            aria-label={color}
                            title={color}
                            aria-pressed={medicine.color === color}
                            onClick={() => setMedicine({ ...medicine, color })}
                        />
                    ))}
                </div>
            </fieldset>
            {error && (
                <p className="text-[#aa3535]" role="alert">
                    {error}
                </p>
            )}
            <EditorFooter deletion={deletion} close={close} label="Save medicine" />
        </form>
    );
}
