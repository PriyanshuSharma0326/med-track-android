import TimeField from '../components/time-field';
import AppColorPicker from '../components/app-color-picker';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Bell,
    Download,
    HardDrive,
    Monitor,
    Moon,
    Pencil,
    Smartphone,
    Sun,
    Tablet,
    Upload,
} from 'lucide-react';
import { useTracker } from '../context/tracker-context';
import { Modal, PageHeading } from '../components/ui';
import { dateKey } from '../lib/dates';
import { downloadFile, readBackup } from '../lib/storage';
import { slots } from '../lib/tracker';
import { ProfileIcon } from '../components/profile';
import { calculateBmi } from '../lib/profile';
import { upcomingNotifications } from '../lib/reminders';
import {
    checkExactAlarms,
    isNativePlatform,
    openExactAlarmSettings,
    requestNativeNotificationPermission,
    syncScheduledNotifications,
} from '../lib/native';

function AutoAppearanceIcon({ size }) {
    return (
        <>
            <Smartphone size={size} aria-hidden="true" className="hidden phone:block" />
            <Tablet size={size} aria-hidden="true" className="hidden compact-layout:block phone:hidden" />
            <Monitor size={size} aria-hidden="true" className="compact-layout:hidden" />
        </>
    );
}

export default function Settings() {
    const { state, update, toast, open } = useTracker();
    const navigate = useNavigate();
    const profile = state.profile;
    const bmi = calculateBmi(profile?.heightCm, profile?.weightKg);
    const bmiCategory = bmi
        ? Number(bmi) < 18.5
            ? 'Underweight'
            : Number(bmi) < 25
              ? 'Normal'
              : Number(bmi) < 30
                ? 'Overweight'
                : 'Obesity'
        : null;
    const measurements = [
        ['Age', profile?.age != null && profile.age + ' years'],
        ['Height', profile?.heightCm && profile.heightCm + ' cm'],
        ['Weight', profile?.weightKg && profile.weightKg + ' kg'],
        [
            'BMI',
            bmi && (
                <>
                    {bmi}{' '}
                    <span className={'bmi-category bmi-category-' + bmiCategory.toLowerCase()}>
                        ({bmiCategory})
                    </span>{' '}
                </>
            ),
        ],
    ].filter(([, value]) => value);
    const [backup, setBackup] = useState(null);
    const [exactAlarmStatus, setExactAlarmStatus] = useState('granted');
    const input = useRef(null);
    const nativeAndroid = isNativePlatform();

    useEffect(() => {
        if (!nativeAndroid) return;
        checkExactAlarms().then(setExactAlarmStatus);
    }, [nativeAndroid]);
    async function importFile(e) {
        const file = e.target.files[0];
        e.target.value = '';
        if (!file) return;
        try {
            setBackup(readBackup(JSON.parse(await file.text())));
        } catch {
            toast('Could not import this file. Choose a valid MedTrack JSON backup.');
        }
    }
    async function enableNotifications() {
        if (nativeAndroid) {
            try {
                const permission = await requestNativeNotificationPermission();
                if (permission === 'granted') {
                    await syncScheduledNotifications(upcomingNotifications(state));
                    const exact = await checkExactAlarms();
                    setExactAlarmStatus(exact);
                    toast('Background alarms enabled for doses and visits.');
                } else {
                    toast(
                        'In-app reminders are active. Allow notifications in Android app settings for closed-app alarms.',
                    );
                }
            } catch {
                toast('Android notifications are unavailable.');
            }
            return;
        }
        if (!('Notification' in window)) return toast('This browser supports in-app reminders only.');
        try {
            const permission = await Notification.requestPermission();
            toast(
                permission === 'granted'
                    ? 'Browser notifications enabled.'
                    : 'In-app reminders are active. Allow notifications in your browser settings for system alerts.',
            );
        } catch {
            toast('Browser notifications are unavailable.');
        }
    }
    return (
        <>
            <PageHeading
                title="Settings"
                description="Manage your profile, reminders, appearance and local data."
            />
            <section className="p-[23px] grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 mb-4 card settings-profile phone:grid-cols-[auto_minmax(0,1fr)] phone:p-4">
                <span className="grid place-items-center shrink-0 w-[37px] h-[37px] rounded-full bg-soft text-accent text-[13px] font-[750] avatar">
                    <ProfileIcon name={profile?.icon} size={26} />
                </span>
                <div className="min-w-0 wrap-anywhere">
                    <h2>{profile?.name ?? 'Your profile'}</h2>
                    <p className="text-xs">
                        {profile ? 'Saved on this device' : 'Choose a name and icon for this device.'}
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-3 phone:col-span-full phone:order-last">
                    {state.introduction !== 'tour' && (
                        <button
                            className="text-button"
                            onClick={() => {
                                if (update((current) => ({ ...current, introduction: 'tour' }))) {
                                    navigate('/', { replace: true });
                                }
                            }}
                        >
                            Take the app tour
                        </button>
                    )}
                    <button className="secondary" onClick={() => open({ type: 'profile' })}>
                        <Pencil size={15} />
                        {profile ? 'Edit profile' : 'Set up profile'}
                    </button>
                </div>
                {measurements.length > 0 && (
                    <dl className="col-span-full grid grid-cols-[repeat(auto-fit,minmax(95px,1fr))] gap-x-4 gap-y-2 border-t border-line pt-3 phone:grid-cols-2">
                        {measurements.map(([label, value]) => (
                            <div key={label}>
                                <dt className="text-xs text-muted">{label}</dt>
                                <dd className="font-semibold tabular-nums">{value}</dd>
                            </div>
                        ))}
                    </dl>
                )}
            </section>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,290px),1fr))] gap-4 items-start">
                <section className="p-[23px] card form">
                    <h2>Dose reminders</h2>
                    <label className="flex items-center gap-2">
                        <input
                            type="checkbox"
                            checked={state.reminders.enabled}
                            onChange={(e) =>
                                update((s) => ({
                                    ...s,
                                    reminders: { ...s.reminders, enabled: e.target.checked },
                                }))
                            }
                        />
                        Remind me about scheduled doses
                    </label>
                    {slots.map((slot) => (
                        <div className="flex items-center gap-2 justify-between setting-row" key={slot}>
                            <label className="capitalize" htmlFor={'reminder-' + slot}>
                                {slot}
                            </label>
                            <TimeField
                                id={'reminder-' + slot}
                                value={state.reminders[slot]}
                                onChange={(time) =>
                                    update((s) => ({ ...s, reminders: { ...s.reminders, [slot]: time } }))
                                }
                            />
                        </div>
                    ))}
                    <p>
                        {nativeAndroid
                            ? 'Alarms are scheduled for the next 14 days and fire even when MedTrack is closed. Opening the app keeps them up to date.'
                            : 'Dose and visit alerts run while MedTrack is open.'}
                    </p>
                    <div className="flex items-center flex-wrap gap-3 actions">
                        <button className="secondary" onClick={enableNotifications}>
                            <Bell size={15} />
                            {nativeAndroid ? 'Enable background alarms' : 'Enable browser notifications'}
                        </button>
                        {nativeAndroid && exactAlarmStatus !== 'granted' && (
                            <button
                                className="secondary"
                                onClick={async () => {
                                    const status = await openExactAlarmSettings();
                                    setExactAlarmStatus(status);
                                }}
                            >
                                Allow exact timing
                            </button>
                        )}
                    </div>
                </section>
                <section className="p-[23px] card form">
                    <h2>Appearance</h2>
                    <div className="flex items-center flex-wrap gap-3 actions">
                        {Object.entries({ auto: AutoAppearanceIcon, light: Sun, dark: Moon }).map(
                            ([theme, Icon]) => (
                                <button
                                    className="secondary capitalize"
                                    key={theme}
                                    aria-pressed={theme === state.theme}
                                    onClick={() => update((s) => ({ ...s, theme }))}
                                >
                                    <Icon size={16} />
                                    {theme}
                                </button>
                            ),
                        )}
                    </div>
                    <p>Auto follows your device’s light or dark appearance.</p>
                    <AppColorPicker
                        value={state.appColor}
                        onChange={(appColor) => update((current) => ({ ...current, appColor }))}
                    />
                </section>
                <section className="p-[23px] card form">
                    <h2 className="flex items-center gap-2 row">
                        <HardDrive size={19} />
                        Workspace backup
                    </h2>
                    <p>
                        Your data is saved in this browser. Export a backup to move it to another device.
                        Backups from the original HTML tracker are supported.
                    </p>
                    <div className="flex items-center flex-wrap gap-3 actions">
                        <button
                            className="secondary"
                            onClick={() =>
                                downloadFile(
                                    JSON.stringify(state, null, 4),
                                    'application/json',
                                    'medtrack-' + dateKey() + '.json',
                                )
                            }
                        >
                            <Download size={15} />
                            Export backup
                        </button>
                        <button className="secondary" onClick={() => input.current.click()}>
                            <Upload size={15} />
                            Import backup
                        </button>
                        <input
                            ref={input}
                            type="file"
                            hidden
                            accept="application/json,.json"
                            onChange={importFile}
                        />
                    </div>
                </section>
            </div>
            {backup && (
                <Modal title="Restore workspace?" close={() => setBackup(null)}>
                    <p className="my-5">
                        This backup contains {backup.medicines.length} medicines and {backup.plans.length}{' '}
                        prescriptions, {backup.visits.length} visits and {backup.expenses.length} expenses.
                        Restoring it replaces this browser’s current workspace.
                    </p>
                    <div className="flex flex-wrap items-center justify-end gap-2 text-right border-t border-t-line pt-4">
                        <button className="secondary" onClick={() => setBackup(null)}>
                            Cancel
                        </button>
                        <button
                            className="primary"
                            onClick={() => {
                                if (update(() => backup)) {
                                    setBackup(null);
                                    toast('Backup restored.');
                                }
                            }}
                        >
                            Restore backup
                        </button>
                    </div>
                </Modal>
            )}
        </>
    );
}
