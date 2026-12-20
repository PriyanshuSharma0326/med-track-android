import DateField from '../components/date-field';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
    Activity,
    ArrowRight,
    CalendarClock,
    Check,
    CheckCheck,
    Clock3,
    ListChecks,
    Plus,
    Quote,
} from 'lucide-react';
import { useTracker } from '../context/tracker-context';
import { dateKey, daysBetween, formatDate, formatTime, offsetDay } from '../lib/dates';
import { medicineLabel, quantityLabel, scheduleFor, slots } from '../lib/tracker';
import { DoseInstruction, Empty, MedicineIcon, PageHeading, slotIcons, Stepper } from '../components/ui';
import Calendar from '../components/calendar';
import SummaryBanner from '../components/summary-banner';

const slotBackground = {
    morning: 'bg-[#faf6eb]',
    afternoon: 'bg-[#f8f2ea]',
    evening: 'bg-[#f1eff7]',
};

function Progress({ total, taken }) {
    const percent = total ? Math.round((100 * taken) / total) : 0;
    return (
        <SummaryBanner
            icon={Activity}
            label="Daily progress"
            title={
                <>
                    {taken} <span>of</span> {quantityLabel(total, 'dose')} taken
                </>
            }
            image="/medicine-still-life.jpg"
            imageClassName="object-cover phone:object-contain phone:w-[70%] phone:translate-x-[18%] hero-art"
        >
            <div className="flex items-center gap-3 max-w-[315px] progress-line">
                <div
                    className="h-1.5 rounded-[20px] flex-1 bg-white/25 overflow-hidden"
                    role="progressbar"
                    aria-label="Daily dose progress"
                    aria-valuenow={percent}
                    aria-valuemin={0}
                    aria-valuemax={100}
                >
                    <i className="block h-full bg-highlight" style={{ width: percent + '%' }} />
                </div>
                <strong className="text-[12px] text-white">{percent}%</strong>
            </div>
            <p className="flex items-center gap-2 mt-[13px] text-white/85 text-[12px]">
                <span className="inline-block w-1.5 h-1.5 rounded-full bg-highlight" />
                {total === 0
                    ? 'No doses scheduled'
                    : total === taken
                      ? 'All doses logged'
                      : quantityLabel(total - taken, 'dose') + ' remaining'}
            </p>
        </SummaryBanner>
    );
}

const encouragementQuotes = [
    'Small steps, taken consistently, can make a real difference.',
    'Your health journey is built one dose and one day at a time.',
    'Showing up for your routine is a quiet win. Keep going.',
    'Every reminder is a chance to choose care for yourself.',
    'Progress does not have to be perfect. Just take the next step.',
    'Taking care of yourself today is an investment in tomorrow.',
    'You deserve the care you give yourself. Keep your routine going.',
];

function DailyEncouragement() {
    const [today, setToday] = useState(dateKey);
    useEffect(() => {
        const now = new Date();
        const midnight = new Date(now);
        midnight.setHours(24, 0, 0, 0);
        const timer = window.setTimeout(
            () => setToday(dateKey()),
            midnight.getTime() - now.getTime() + 50,
        );
        return () => window.clearTimeout(timer);
    }, [today]);

    const day = Math.floor(new Date(today + 'T00:00:00').getTime() / 86400000);
    const quoteIndex = ((day % encouragementQuotes.length) + encouragementQuotes.length) %
        encouragementQuotes.length;
    const quote = encouragementQuotes[quoteIndex];

    return (
        <aside className="flex items-center gap-3 mt-4 p-4 card phone:p-3.5" aria-live="polite">
            <span className="grid place-items-center size-9 shrink-0 rounded-full bg-soft text-accent">
                <Quote size={17} aria-hidden="true" />
            </span>
            <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted">
                    A little reminder
                </p>
                <blockquote className="mt-0.5 font-semibold">{quote}</blockquote>
            </div>
        </aside>
    );
}

function Schedule({ doses }) {
    const { state, date, setDate, mark, open } = useTracker();
    const [filter, setFilter] = useState('all');
    const [expandedSlots, setExpandedSlots] = useState({});
    const future = date > dateKey();
    useEffect(() => setExpandedSlots({}), [date]);
    return (
        <section className="mt-[27px] phone:mt-5.5">
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 schedule-heading">
                <div className="flex items-center gap-[9px] whitespace-nowrap panel-title">
                    <h2>Dose schedule</h2>
                    <span className="count">{doses.length}</span>
                </div>
                <div className="flex shrink-0 items-center gap-2 whitespace-nowrap text-[12px] text-muted">
                    <DateField
                        aria-label="Schedule date"
                        value={date}
                        caption={formatDate(date, { month: 'short', day: 'numeric' })}
                        onChange={setDate}
                    />
                    <Stepper
                        label="day"
                        previous={() => setDate(offsetDay(date, -1))}
                        next={() => setDate(offsetDay(date, 1))}
                    />
                </div>
            </div>
            <div
                className="flex flex-wrap gap-2 mt-[15px] mx-0 mb-[17px] small-phone:gap-[5px] filters"
                aria-label="Filter doses"
            >
                {['all', ...slots].map((slot) => (
                    <button aria-pressed={filter === slot} key={slot} onClick={() => setFilter(slot)}>
                        {slot === 'all' ? 'All doses' : slot}
                    </button>
                ))}
            </div>
            {future && doses.length > 0 && (
                <p className="mb-3 text-sm">You can log these doses on their scheduled date.</p>
            )}
            {slots
                .filter((slot) => filter === 'all' || slot === filter)
                .map((slot) => {
                    const rows = doses.filter((row) => row.slot === slot);
                    if (!rows.length) return null;
                    const visibleRows = expandedSlots[slot] ? rows : rows.slice(0, 3);
                    const Icon = slotIcons[slot];
                    const available = rows.filter((row) => row.validDose || row.taken);
                    const all = available.length > 0 && available.every((row) => row.taken);
                    return (
                        <article key={slot} className="overflow-hidden mb-4.5 card">
                            <header
                                className={`flex items-center gap-[11px] border-b border-line px-4.5 py-3.5 text-[#39382d] phone:px-[15px] phone:py-3 ${slotBackground[slot]}`}
                            >
                                <span
                                    className={`grid size-9.5 shrink-0 place-items-center rounded-[10px] ${slot === 'evening' ? 'bg-[#e5dff1] text-[#72618d]' : 'bg-[#f8e8bf] text-[#a26c21]'}`}
                                >
                                    <Icon size={22} />
                                </span>
                                <div>
                                    <h3 className="capitalize">{slot}</h3>
                                    <div className="flex gap-1.5 items-center text-[11px] mt-px text-[#726e5d]">
                                        {formatTime(state.reminders[slot])}
                                        <span>·</span>
                                        {quantityLabel(rows.length, 'dose')}
                                    </div>
                                </div>
                                <button
                                    className="flex items-center gap-1.5 ml-auto text-[#615e50] font-[610] text-[11px] py-[5px] px-2 rounded-md border border-[#dedbcf] bg-[#ffffff70]"
                                    disabled={future || !available.length}
                                    onClick={() =>
                                        mark(
                                            available.map((row) => row.key),
                                            !all,
                                        )
                                    }
                                >
                                    <CheckCheck size={15} />
                                    {all ? 'Undo all' : 'Mark all'}
                                </button>
                            </header>
                            {visibleRows.map(
                                ({ key, medicine, quantity, note, taken, validDose }) => (
                                    <button
                                        className={
                                            'flex items-center text-left w-full gap-[13px] py-3.5 px-[19px] border-b border-b-line min-h-17.5 last:border-b-0 hover:bg-subtle phone:py-3 phone:px-[15px]' +
                                            (taken ? ' taken' : '')
                                        }
                                        key={key}
                                        disabled={future || (!validDose && !taken)}
                                        onClick={() => mark([key], !taken)}
                                        aria-pressed={!!taken}
                                        aria-label={
                                            (taken ? 'Undo ' : 'Mark taken ') +
                                            medicineLabel(medicine) +
                                            ', ' +
                                            slot
                                        }
                                    >
                                        <MedicineIcon color={medicine.color} form={medicine.form} />
                                        <span className="min-w-0 dose-info">
                                            <strong className="font-display block text-[14px] tracking-[-0.025em] font-[780] small-phone:text-[13px]">
                                                {medicineLabel(medicine)}
                                            </strong>
                                            <span className="block text-muted text-[12px] mt-[3px]">
                                                {quantityLabel(quantity, medicine.form)}
                                                {!validDose &&
                                                    ' · Review the dose quantity in Prescriptions'}
                                                <DoseInstruction note={note} />
                                            </span>
                                        </span>
                                        <span
                                            className="grid place-items-center shrink-0 w-5.5 h-5.5 ml-auto border-[1.5px] border-line rounded-full dose-check"
                                            title={taken || 'Mark taken'}
                                        >
                                            {taken && <Check size={14} />}
                                        </span>
                                    </button>
                                ),
                            )}
                            {rows.length > 3 && (
                                <button
                                    className="w-full py-3 border-t border-line text-sm font-semibold text-accent hover:bg-subtle"
                                    aria-expanded={!!expandedSlots[slot]}
                                    onClick={() =>
                                        setExpandedSlots((current) => ({
                                            ...current,
                                            [slot]: !current[slot],
                                        }))
                                    }
                                >
                                    {expandedSlots[slot] ? 'View less' : 'View more'}
                                </button>
                            )}
                        </article>
                    );
                })}
            {!doses.some((row) => filter === 'all' || row.slot === filter) && (
                <Empty
                    action={
                        <button className="text-button" onClick={() => open({ type: 'plan' })}>
                            New prescription <Plus size={14} />
                        </button>
                    }
                >
                    No {filter === 'all' ? '' : filter + ' '}doses scheduled for this date.
                </Empty>
            )}
        </section>
    );
}

export function FollowUpCard() {
    const { state, open } = useTracker();
    const today = dateKey();
    const visit = state.visits
        .filter((v) => !v.done && v.date >= today)
        .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time))[0];
    return (
        <section className="p-4.5 compact-layout:p-[15px] card follow-card">
            <div className="flex items-center justify-between gap-2 card-heading">
                <div className="flex items-center gap-[9px] panel-title">
                    <CalendarClock size={18} />
                    <h2>Next follow-up</h2>
                </div>
                <Link aria-label="View follow-up visits" to="/visits">
                    <ArrowRight size={17} />
                </Link>
            </div>
            {visit ? (
                <>
                    <div className="flex items-center gap-[11px] mt-4.5 mx-0 mb-[15px]">
                        <div className="inline-flex flex-col items-center justify-center shrink-0 w-[45px] h-12.5 text-[#815923] bg-[#fbefd4] border border-[#edddbb] rounded-[9px] date-tile">
                            <span className="text-[9px] font-[750] uppercase tracking-[0.09em]">
                                {formatDate(visit.date, { month: 'short' })}
                            </span>
                            <b>{Number(visit.date.slice(-2))}</b>
                        </div>
                        <div className="min-w-0 wrap-anywhere">
                            <strong className="font-display text-[13px] font-[750]">{visit.title}</strong>
                            <p className="text-[11px] text-muted">{visit.doctor}</p>
                        </div>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[11px] text-muted border-t border-t-line pt-3">
                        <span className="flex items-center gap-2 row">
                            <Clock3 size={14} />
                            {visit.date === today
                                ? 'Today'
                                : 'In ' + daysBetween(today, visit.date) + ' days'}
                        </span>
                        <button
                            className="text-button"
                            onClick={() => open({ type: 'view-visit', entity: visit })}
                        >
                            Details <ArrowRight size={13} />
                        </button>
                    </div>
                </>
            ) : (
                <Empty
                    action={
                        <button className="text-button" onClick={() => open({ type: 'visit' })}>
                            Add a visit <Plus size={14} />
                        </button>
                    }
                >
                    No upcoming visits.
                </Empty>
            )}
        </section>
    );
}

export default function Overview() {
    const { state, date, open } = useTracker();
    const doses = scheduleFor(state, date);
    return (
        <>
            <PageHeading
                className="mobile-nav:flex-col mobile-nav:items-start"
                title="Daily overview"
                description={formatDate(date, {
                    weekday: 'long',
                    month: 'long',
                    day: 'numeric',
                    year: 'numeric',
                })}
            >
                <button className="primary" onClick={() => open({ type: 'plan' })}>
                    <Plus size={17} />
                    New prescription
                </button>
            </PageHeading>
            <div className="grid grid-cols-[minmax(0,1fr)_minmax(255px,30%)] items-start gap-5.5 compact-layout:grid-cols-[minmax(0,1fr)_248px] compact-layout:gap-[15px] phone:grid-cols-1">
                <div className="min-w-0">
                    <Progress total={doses.length} taken={doses.filter((d) => d.taken).length} />
                    <DailyEncouragement />
                    <Schedule doses={doses} />
                </div>
                <aside className="min-w-0 grid gap-[17px] phone:grid-cols-[repeat(auto-fit,minmax(min(100%,245px),1fr))] phone:items-start">
                    <Calendar key={date.slice(0, 7)} />
                    <FollowUpCard />
                    <Link
                        to="/journal"
                        className="border border-line rounded-[14px] hover:bg-subtle flex items-center py-3.5 px-4 gap-[11px] bg-soft journal-link"
                    >
                        <span className="inline-flex items-center justify-center shrink-0 rounded-[10px] w-9.5 h-9.5 bg-soft text-accent mini-icon">
                            <ListChecks size={20} />
                        </span>
                        <div>
                            <strong className="font-[730] text-[13px]">Daily check-in</strong>
                            <small className="block">Log symptoms and notes</small>
                        </div>
                        <ArrowRight size={16} />
                    </Link>
                </aside>
            </div>
        </>
    );
}
