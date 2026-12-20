import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTracker } from '../context/tracker-context';
import { avatars, bmiSummary, calculateBmi } from '../lib/profile';
import { Field } from './medicine-form';
import { Modal } from './ui';

export function ProfileIcon({ name = 'Person', size = 20 }) {
    const [glyph, color] = avatars[name] ?? avatars.Person;
    return (
        <span
            aria-hidden="true"
            className={
                'inline-grid place-items-center w-[1.7em] h-[1.7em] rounded-full leading-none profile-glyph ' +
                color
            }
            style={{ fontSize: size }}
        >
            {glyph}
        </span>
    );
}

export default function ProfileEditor({ welcome }) {
    const { state, update, close, toast } = useTracker();
    const navigate = useNavigate();
    const [draft, setDraft] = useState(
        () => state.profile ?? { name: '', icon: 'Person', age: null, heightCm: null, weightKg: null },
    );
    const bmi = calculateBmi(draft.heightCm, draft.weightKg);
    function change(key, value) {
        setDraft((current) => ({ ...current, [key]: value }));
    }
    function dismiss() {
        if (welcome) {
            if (!update((current) => ({ ...current, introduction: 'tour' }))) return;
            navigate('/', { replace: true });
        }
        close();
    }
    function save(event) {
        event.preventDefault();
        const firstProfile = !state.profile;
        const optionalNumber = (value) => (value === null || value === '' ? null : Number(value));
        const profile = {
            name: draft.name.trim(),
            icon: draft.icon,
            age: optionalNumber(draft.age),
            heightCm: optionalNumber(draft.heightCm),
            weightKg: optionalNumber(draft.weightKg),
        };
        if (
            update((current) => ({
                ...current,
                profile,
                ...(firstProfile && { introduction: bmiSummary(profile) ? 'bmi' : 'tour' }),
            }))
        ) {
            if (firstProfile) navigate('/', { replace: true });
            close();
            if (!firstProfile) toast('Profile saved.');
        }
    }
    return (
        <Modal title={state.profile ? 'Edit profile' : 'Set up your profile'} close={dismiss}>
            <form className="form" onSubmit={save}>
                <Field label="Name">
                    <input
                        autoComplete="given-name"
                        required
                        pattern=".*\S.*"
                        maxLength={80}
                        value={draft.name}
                        onChange={(e) => change('name', e.target.value)}
                    />
                </Field>
                <fieldset>
                    <legend className="mb-2">Profile icon · {draft.icon}</legend>
                    <div className="grid grid-cols-6 gap-[7px] small-phone:grid-cols-5">
                        {Object.keys(avatars).map((name) => (
                            <button
                                key={name}
                                type="button"
                                className="grid place-items-center justify-self-center w-11 h-11 max-w-full rounded-full avatar-choice"
                                aria-label={name}
                                title={name}
                                aria-pressed={draft.icon === name}
                                onClick={() => change('icon', name)}
                            >
                                <ProfileIcon name={name} size={24} />
                            </button>
                        ))}
                    </div>
                </fieldset>
                <div className="grid grid-cols-[repeat(auto-fit,minmax(95px,1fr))] gap-3">
                    {[
                        ['age', 'Age (years)'],
                        ['heightCm', 'Height (cm)'],
                        ['weightKg', 'Weight (kg)'],
                    ].map(([key, label]) => (
                        <Field key={key} label={label}>
                            <input
                                type="number"
                                min={key === 'age' ? 0 : 0.1}
                                step={key === 'age' ? 1 : 'any'}
                                value={draft[key] ?? ''}
                                onChange={(e) => change(key, e.target.value)}
                            />
                        </Field>
                    ))}
                </div>
                {!welcome && (
                    <div className="grid gap-1 bg-soft text-accent rounded-[10px] p-3.5">
                        <strong>Body mass index (BMI)</strong>
                        <output>{bmi ? bmi + ' kg/m²' : 'Enter height and weight to see your BMI.'}</output>
                    </div>
                )}
                <div className="flex flex-wrap items-center justify-end gap-2 text-right border-t border-t-line pt-4">
                    <button type="button" className="secondary" onClick={dismiss}>
                        {welcome ? 'Skip for now' : 'Cancel'}
                    </button>
                    <button className="primary" type="submit">
                        Save profile
                    </button>
                </div>
            </form>
        </Modal>
    );
}
