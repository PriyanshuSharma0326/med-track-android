import { useState } from 'react';
import { useTracker } from '../context/tracker-context';
import { adjustStock, remainingUnits } from '../lib/expenses';
import { doseStep, medicineLabel, quantityLabel, sortMedicines, validQuantity } from '../lib/tracker';
import Dropdown from './dropdown';
import { Field } from './medicine-form';
import { Modal } from './ui';

export default function StockEditor({ close }) {
    const { state, update, toast } = useTracker();
    const [id, setId] = useState('');
    const [count, setCount] = useState('');
    const medicine = state.medicines.find((m) => m.id === id);
    const current = remainingUnits(state).get(id) || 0;
    function save(event) {
        event.preventDefault();
        if (!medicine || count === '' || !validQuantity(Number(count), medicine.form)) return;
        if (update((latest) => adjustStock(latest, id, Number(count)))) {
            toast('Stock count updated.');
            close();
        }
    }
    return (
        <Modal title="Adjust medicines" close={close}>
            <form className="form" onSubmit={save}>
                <p>
                    Enter the amount you have on hand today. Future purchases and logged doses will update
                    this count.
                </p>
                <Field label="Medicine">
                    <Dropdown
                        value={id}
                        placeholder="Select medicine"
                        options={sortMedicines(state.medicines).map((m) => ({
                            value: m.id,
                            label: medicineLabel(m),
                        }))}
                        onChange={(value) => {
                            setId(value);
                            setCount('');
                        }}
                    />
                </Field>
                {medicine && (
                    <>
                        <p>Current stock: {quantityLabel(current, medicine.form)}</p>
                        <Field label={`New count (${medicine.form})`}>
                            <input
                                type="number"
                                min="0"
                                max={Number.MAX_SAFE_INTEGER}
                                step={doseStep(medicine.form)}
                                required
                                value={count}
                                onChange={(e) => setCount(e.target.value)}
                            />
                        </Field>
                    </>
                )}
                <div className="flex flex-wrap justify-end gap-2 border-t border-line pt-4">
                    <button className="secondary" type="button" onClick={close}>
                        Cancel
                    </button>
                    <button className="primary" disabled={!medicine || count === ''}>
                        Save count
                    </button>
                </div>
            </form>
        </Modal>
    );
}
