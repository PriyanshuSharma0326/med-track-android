import { useState } from 'react';
import { Plus, Search, X } from 'lucide-react';
import { useTracker } from '../context/tracker-context';

const suggestions = [
    'Acidity',
    'Appetite loss',
    'Back pain',
    'Bloating',
    'Blurred vision',
    'Body aches',
    'Bruising',
    'Changes in taste',
    'Chills',
    'Cold Feet',
    'Constipation',
    'Cough',
    'Diarrhea',
    'Difficulty sleeping',
    'Dizziness',
    'Drowsiness',
    'Dry eyes',
    'Dry mouth',
    'Dry skin',
    'Excessive sweating',
    'Fatigue',
    'Flushing',
    'Gas',
    'Hair thinning',
    'Headache',
    'Heartburn',
    'Hiccups',
    'Increased appetite',
    'Increased thirst',
    'Increased urination',
    'Irritability',
    'Itching',
    'Joint pain',
    'Leg cramps',
    'Light sensitivity',
    'Lightheadedness',
    'Metallic taste',
    'Mood changes',
    'Mouth sores',
    'Muscle pain',
    'Nasal congestion',
    'Nausea',
    'Night sweats',
    'Numbness',
    'Palpitations',
    'Restlessness',
    'Ringing in ears',
    'Runny nose',
    'Skin rash',
    'Sore throat',
    'Steroid Acne',
    'Stomach cramps',
    'Stomach pain',
    'Swelling',
    'Tingling',
    'Tremor',
    'Upper-Body Heat',
    'Vomiting',
    'Weakness',
    'Weight gain',
    'Weight loss',
];
const normalize = (text) => text.trim().replace(/\s+/g, ' ').toLowerCase();

export default function SideEffectPicker({ selected, onChange }) {
    const { state, update } = useTracker();
    const [search, setSearch] = useState('');
    const [custom, setCustom] = useState('');
    const catalog = new Map();
    for (const text of [
        ...suggestions,
        ...state.customEffects,
        ...Object.values(state.logs).flatMap((log) => log.effects),
        ...selected,
    ]) {
        if (!catalog.has(normalize(text))) catalog.set(normalize(text), text);
    }
    const chosen = new Set(selected.map(normalize));
    const matches = [...catalog.values()].filter(
        (name) => normalize(name).includes(normalize(search)) && !chosen.has(normalize(name)),
    );
    function addCustom() {
        const key = normalize(custom);
        if (!key) return;
        const name = catalog.get(key) || custom.trim().replace(/\s+/g, ' ');
        if (
            !catalog.has(key) &&
            !update((s) => ({
                ...s,
                customEffects: s.customEffects.some((e) => normalize(e) === key)
                    ? s.customEffects
                    : [...s.customEffects, name],
            }))
        )
            return;
        if (!chosen.has(key)) onChange([...selected, name]);
        setCustom('');
    }

    return (
        <fieldset className="min-w-0 effect-picker">
            <legend>Side effects</legend>
            {selected.length > 0 && (
                <div
                    className="flex items-center flex-wrap gap-3 mt-2 actions tags selected-effects"
                    aria-label="Selected side effects"
                >
                    {selected.map((name) => (
                        <button
                            type="button"
                            key={name}
                            aria-label={'Remove ' + name}
                            aria-pressed="true"
                            onClick={() => onChange(selected.filter((effect) => effect !== name))}
                        >
                            {name}
                            <X size={12} />
                        </button>
                    ))}
                </div>
            )}
            <label className="flex items-center gap-2 bg-surface border border-line rounded-[9px] pl-3 max-w-[380px] mb-5 text-muted search-box">
                <Search size={16} />
                <input
                    aria-label="Search side effects"
                    placeholder="Search side effects"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter') e.preventDefault();
                    }}
                />
            </label>
            <div
                className="flex items-center flex-wrap gap-3 mt-2 max-h-36 overflow-y-auto p-[3px] content-start actions tags"
                aria-label="Available side effects"
            >
                {matches.map((name) => (
                    <button type="button" key={name} onClick={() => onChange([...selected, name])}>
                        {name}
                    </button>
                ))}
                {!matches.length && <small>No matching side effects.</small>}
            </div>
            <div className="flex gap-2 mt-3">
                <input
                    className="flex-1"
                    aria-label="Custom side effect"
                    placeholder="Enter a custom side effect"
                    value={custom}
                    onChange={(e) => setCustom(e.target.value)}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                            e.preventDefault();
                            addCustom();
                        }
                    }}
                />
                <button type="button" className="secondary" disabled={!custom.trim()} onClick={addCustom}>
                    <Plus size={15} />
                    Add
                </button>
            </div>
        </fieldset>
    );
}
