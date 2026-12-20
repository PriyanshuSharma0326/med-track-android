import SideEffectPicker from '../components/side-effect-picker';
import DateField from '../components/date-field';
import { useRef, useState } from 'react';
import { BookOpen, ChevronRight, Download, Pencil, Save } from 'lucide-react';
import SummaryBanner from '../components/summary-banner';
import { useTracker } from '../context/tracker-context';
import { PageHeading, Stepper } from '../components/ui';
import { dateKey, formatDate, offsetDay, validDate } from '../lib/dates';
import { periodRange, shiftPeriod } from '../lib/expenses';

const generalScale = ['Very low', 'Low', 'Moderate', 'High', 'Very high'];
const scales = { pain: generalScale, balance: generalScale, energy: generalScale };
const metricName = (log, field) => log.metricNames?.[field] ?? field;
const blank = {
    pain: 0,
    balance: 0,
    energy: 0,
    metricNames: { pain: 'Pain', balance: 'Balance', energy: 'Energy' },
    effects: [],
    note: '',
};

function CheckIn({ date }) {
    const { state, update, toast } = useTracker();
    const saved = state.logs[date];
    const [draft, setLog] = useState(null);
    const future = date > dateKey();
    if (future && !saved) {
        return <p className="card p-[23px]">You can check in on this date when it arrives.</p>;
    }
    if (saved && !draft) {
        return (
            <section className="card grid gap-5 p-[23px]">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2>Daily check-in</h2>
                    <button className="secondary" disabled={future} onClick={() => setLog(saved)}>
                        <Pencil size={15} /> Edit check-in
                    </button>
                </div>
                <dl className="grid grid-cols-[repeat(auto-fit,minmax(115px,1fr))] gap-3 phone:grid-cols-1 phone:gap-2">
                    {Object.entries(scales).map(([field, descriptions]) => {
                        return (
                            <div
                                key={field}
                                className="rounded-lg bg-subtle p-3 phone:flex phone:items-baseline phone:justify-between phone:gap-3"
                            >
                                <dt className="text-xs font-semibold capitalize text-muted">
                                    {metricName(saved, field)}
                                </dt>
                                <dd className="mt-1 font-semibold phone:mt-0 phone:text-right">
                                    {saved[field]
                                        ? `${saved[field]}/5 · ${descriptions[saved[field] - 1]}`
                                        : 'Unrated'}
                                </dd>
                            </div>
                        );
                    })}
                </dl>
                <div>
                    <h3>Side effects</h3>
                    {saved.effects.length ? (
                        <ul className="mt-2 flex flex-wrap gap-2">
                            {saved.effects.map((effect) => (
                                <li
                                    key={effect}
                                    className="max-w-full wrap-anywhere rounded-full bg-soft px-3 py-1 text-sm text-accent"
                                >
                                    {effect}
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p>None recorded</p>
                    )}
                </div>
                <div>
                    <h3>Notes</h3>
                    <p className="mt-1 whitespace-pre-wrap wrap-anywhere">
                        {saved.note || 'No notes recorded'}
                    </p>
                </div>
            </section>
        );
    }
    const log = draft ?? blank;
    return (
        <form
            className="p-[23px] card form"
            onSubmit={(e) => {
                e.preventDefault();
                if (date > dateKey()) return toast('Choose today or an earlier date to save a check-in.');
                if (update((s) => ({ ...s, logs: { ...s.logs, [date]: log } }))) {
                    setLog(null);
                    toast('Daily check-in saved.');
                }
            }}
        >
            <h2>Daily check-in</h2>
            {Object.entries(scales).map(([field, descriptions]) => {
                return (
                    <fieldset key={field} className="min-w-0">
                        <legend className="phone:w-full">
                            <input
                                aria-label={`Check-in score name ${field}`}
                                className="w-[280px] max-w-full phone:w-full"
                                value={metricName(log, field)}
                                onChange={(event) =>
                                    setLog({
                                        ...log,
                                        metricNames: { ...log.metricNames, [field]: event.target.value },
                                    })
                                }
                                placeholder={`Name this score (e.g. ${field})`}
                            />
                        </legend>
                        <div className="grid grid-cols-5 gap-1 max-w-[460px] mt-2 ratings phone:grid-cols-6 phone:gap-2">
                            {descriptions.map((description, index) => {
                                const n = index + 1;
                                return (
                                    <button
                                        className={`border border-line rounded-lg flex flex-col items-center gap-[3px] py-1.5 px-0.5 phone:col-span-2 ${index === 3 ? 'phone:col-start-2' : ''} ${index === 4 ? 'phone:col-start-4' : ''}`}
                                        type="button"
                                        key={n}
                                        aria-label={field + ' ' + n + ' of 5, ' + description}
                                        aria-pressed={log[field] === n}
                                        onClick={() => setLog({ ...log, [field]: log[field] === n ? 0 : n })}
                                    >
                                        <strong>{n}</strong>
                                        <span>{description}</span>
                                    </button>
                                );
                            })}
                        </div>
                    </fieldset>
                );
            })}
            <SideEffectPicker selected={log.effects} onChange={(effects) => setLog({ ...log, effects })} />
            <label className="field">
                <span>Notes</span>
                <textarea
                    rows="3"
                    value={log.note}
                    onChange={(e) => setLog({ ...log, note: e.target.value })}
                    placeholder="How did you feel?"
                />
            </label>
            <div className="flex flex-wrap gap-2">
                {saved && (
                    <button type="button" className="secondary" onClick={() => setLog(null)}>
                        Cancel
                    </button>
                )}
                <button className="primary">
                    <Save size={15} />
                    Save check-in
                </button>
            </div>
        </form>
    );
}

function Report({ date }) {
    const { state, toast } = useTracker();
    const [period, setPeriod] = useState('Month');
    const [anchor, setAnchor] = useState(date);
    const [custom, setCustom] = useState(null);
    const { start: from, end: to } = period === 'Date range' ? custom : periodRange(period, anchor);
    function movePeriod(direction) {
        const next = shiftPeriod(period, anchor, direction);
        if (validDate(next)) setAnchor(next);
    }
    const [exporting, setExporting] = useState(false);
    async function exportReport(e) {
        e.preventDefault();
        setExporting(true);
        try {
            const { downloadCareSummary } = await import('../lib/spreadsheets');
            await downloadCareSummary(state, from, to, scales);
        } catch {
            toast('Could not download the care summary. Please try again.');
        } finally {
            setExporting(false);
        }
    }
    return (
        <form className="p-[23px] card form" onSubmit={exportReport}>
            <h2>Care summary</h2>
            <p>Download your medicine log, dose totals, and daily check-ins as an Excel spreadsheet.</p>
            <div role="group" aria-label="Care summary period" className="filters flex flex-wrap gap-2">
                {['Week', 'Month', 'Year', 'Date range'].map((choice) => (
                    <button
                        key={choice}
                        type="button"
                        aria-pressed={period === choice}
                        onClick={() => {
                            if (choice === 'Date range' && !custom) setCustom({ start: from, end: to });
                            setPeriod(choice);
                        }}
                    >
                        {choice}
                    </button>
                ))}
            </div>
            {period === 'Date range' ? (
                <>
                    <label className="field">
                        From
                        <DateField
                            required
                            max={to}
                            value={from}
                            onChange={(start) => setCustom({ start, end: to })}
                        />
                    </label>
                    <label className="field">
                        Through
                        <DateField
                            required
                            min={from}
                            value={to}
                            onChange={(end) => setCustom({ start: from, end })}
                        />
                    </label>
                </>
            ) : (
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold">
                        {formatDate(from)} – {formatDate(to)}
                    </span>
                    <Stepper
                        label={period.toLowerCase()}
                        previous={() => movePeriod(-1)}
                        next={() => movePeriod(1)}
                    />
                </div>
            )}
            <button className="secondary" disabled={exporting}>
                <Download size={15} />
                {exporting ? 'Preparing spreadsheet…' : 'Download summary (.xlsx)'}
            </button>
        </form>
    );
}

function RecentCheckIns({ logs, selected, onSelect }) {
    const today = dateKey();
    const days = Array.from({ length: 10 }, (_, index) => offsetDay(today, -index)).filter(
        (day) => logs[day],
    );
    return (
        <section className="card p-[23px]">
            <h2>Recent check-ins</h2>
            <p className="mt-1 text-xs">Last 10 days</p>
            {days.length ? (
                <ul className="mt-4 grid grid-cols-1 gap-2">
                    {days.map((day) => {
                        const log = logs[day];
                        const scores = Object.keys(scales)
                            .filter((field) => log[field])
                            .map((field) => `${metricName(log, field)} ${log[field]}/5`);
                        const preview = log.note.trim() || log.effects.join(', ') || scores.join(' · ');
                        return (
                            <li key={day}>
                                <button
                                    type="button"
                                    aria-current={day === selected ? 'date' : undefined}
                                    className="flex w-full items-center gap-3 rounded-xl border border-line px-3 py-2.5 text-left hover:bg-subtle aria-[current=date]:border-accent aria-[current=date]:bg-soft"
                                    onClick={() => onSelect(day)}
                                    aria-label={`View check-in for ${formatDate(day)}`}
                                >
                                    <time
                                        dateTime={day}
                                        className="grid size-11 shrink-0 place-content-center rounded-lg bg-subtle text-center text-accent"
                                    >
                                        <span className="text-[10px] font-semibold uppercase tracking-wide">
                                            {formatDate(day, { month: 'short' })}
                                        </span>
                                        <span className="text-lg font-bold leading-none tabular-nums">
                                            {Number(day.slice(-2))}
                                        </span>
                                    </time>
                                    <span className="min-w-0 flex-1">
                                        <strong className="block text-sm">
                                            {day === today
                                                ? 'Today'
                                                : day === offsetDay(today, -1)
                                                  ? 'Yesterday'
                                                  : formatDate(day, { weekday: 'long' })}
                                        </strong>
                                        {preview && (
                                            <span className="block truncate text-xs text-muted">
                                                {preview}
                                            </span>
                                        )}
                                    </span>
                                    <ChevronRight
                                        size={15}
                                        className="shrink-0 text-muted"
                                        aria-hidden="true"
                                    />
                                </button>
                            </li>
                        );
                    })}
                </ul>
            ) : (
                <p className="mt-3">No check-ins saved in the last 10 days.</p>
            )}
        </section>
    );
}

export default function Journal() {
    const { state, date, setDate } = useTracker();
    const entry = useRef(null);
    return (
        <>
            <PageHeading
                title="Health journal"
                description="Track how you feel alongside your medication history."
            >
                <DateField
                    aria-label="Journal date"

                    value={date}
                    onChange={setDate}
                />
            </PageHeading>
            <div className="grid grid-cols-[minmax(0,1fr)_minmax(255px,30%)] items-start gap-5.5 compact-layout:grid-cols-[minmax(0,1fr)_248px] compact-layout:gap-[15px] phone:grid-cols-1">
                <div className="grid min-w-0 gap-5">
                    <SummaryBanner
                        icon={BookOpen}
                        label="Journal entry"
                        title={state.logs[date] ? 'Check-in saved' : 'No check-in yet'}
                        image="/journal-banner.webp"
                    >
                        <p className="text-xs text-white/85">
                            {formatDate(date, {
                                weekday: 'long',
                                month: 'long',
                                day: 'numeric',
                                year: 'numeric',
                            })}
                        </p>
                    </SummaryBanner>
                    <div ref={entry} tabIndex={-1}>
                        <CheckIn key={date} date={date} />
                    </div>
                </div>
                <aside className="grid min-w-0 grid-cols-1 gap-5">
                    <Report key={'report-' + date} date={date} />
                    <RecentCheckIns
                        logs={state.logs}
                        selected={date}
                        onSelect={(day) => {
                            setDate(day);
                            entry.current?.focus({ preventScroll: true });
                            entry.current?.scrollIntoView({ block: 'start' });
                        }}
                    />
                </aside>
            </div>
        </>
    );
}
