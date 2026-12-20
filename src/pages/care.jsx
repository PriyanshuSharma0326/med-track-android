import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
    CalendarDays,
    Check,
    ClipboardList,
    Download,
    Eye,
    Pencil,
    Plus,
    Search,
    SlidersHorizontal,
} from 'lucide-react';
import StockEditor from '../components/stock-editor';
import Dropdown from '../components/dropdown';
import { useTracker } from '../context/tracker-context';
import { Empty, MedicineIcon, PageHeading } from '../components/ui';
import { dateKey, formatDate, formatTime } from '../lib/dates';
import { courseDays, medicineLabel, quantityLabel, sortMedicines } from '../lib/tracker';
import { remainingUnits } from '../lib/expenses';
import { exportVisit } from '../lib/reminders';

export function Medicines() {
    const { state, open } = useTracker();
    const [search, setSearch] = useState('');
    const [form, setForm] = useState('All forms');
    const [stockFilter, setStockFilter] = useState('All');
    const [adjusting, setAdjusting] = useState(false);
    const counts = remainingUnits(state);
    const matches = sortMedicines(
        state.medicines.filter(
            (m) => {
                const count = counts.get(m.id) ?? 0;
                const matchesStock =
                    stockFilter === 'All' ||
                    (stockFilter === 'In stock' && count > 0) ||
                    (stockFilter === 'Low stock' && count >= 1 && count <= 5) ||
                    (stockFilter === 'Out of stock' && count === 0);

                return (
                    (form === 'All forms' || m.form === form) &&
                    matchesStock &&
                    [m.name, m.strength, m.form, medicineLabel(m)]
                        .join(' ')
                        .toLowerCase()
                        .includes(search.trim().toLowerCase())
                );
            },
        ),
    );
    return (
        <>
            <PageHeading
                title="Medicine cabinet"
                description="Stock on hand from your purchases, logged doses, and count adjustments."
                className="phone:flex-col"
            >
                <div className="flex flex-wrap gap-2">
                    <button className="primary" onClick={() => open({ type: 'medicine' })}>
                        <Plus size={16} />
                        Add medicine
                    </button>
                    <button
                        className="secondary"
                        disabled={!state.medicines.length}
                        onClick={() => setAdjusting(true)}
                    >
                        <SlidersHorizontal size={16} /> Adjust medicines
                    </button>
                </div>
            </PageHeading>
            {adjusting && <StockEditor close={() => setAdjusting(false)} />}
            <label className="flex items-center gap-2 bg-surface border border-line rounded-[9px] pl-3 max-w-[380px] mb-5 text-muted search-box">
                <Search size={17} />
                <input
                    aria-label="Search medicines"
                    placeholder="Search medicines"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                />
            </label>
            <div className="flex flex-wrap gap-4 mb-5">
                <label className="field w-full max-w-[380px]">
                    <span>Filter by form</span>
                    <Dropdown
                        value={form}
                        onChange={setForm}
                        label="Filter by form"
                        options={[
                            'All forms',
                            ...[...new Set(state.medicines.map((medicine) => medicine.form))].sort(),
                        ]}
                    />
                </label>
                <label className="field w-full max-w-[380px]">
                    <span>Filter by stock</span>
                    <Dropdown
                        value={stockFilter}
                        onChange={setStockFilter}
                        label="Filter by stock"
                        options={['All', 'In stock', 'Low stock', 'Out of stock']}
                    />
                </label>
            </div>
            <p className="text-muted text-sm mb-3" aria-live="polite">
                {matches.length} {matches.length === 1 ? 'medicine' : 'medicines'} shown
            </p>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,290px),1fr))] gap-4 items-start">
                {matches.map((m) => (
                    <article
                        key={m.id}
                        className={
                            'hover:bg-subtle flex items-center gap-3 text-left p-[17px] card library-item' +
                            (counts.get(m.id) > 0
                                ? counts.get(m.id) <= 5
                                    ? ' low-stock'
                                    : ''
                                : ' out-of-stock')
                        }
                    >
                        <MedicineIcon color={m.color} form={m.form} />
                        <div className="min-w-0 wrap-anywhere">
                            <strong>{medicineLabel(m)}</strong>
                            <p>{m.form}</p>
                            <small className="inline-block mt-1.5 text-accent text-[11px] font-[650] stock-count">
                                {counts.get(m.id) > 0
                                    ? quantityLabel(counts.get(m.id), m.form) + ' remaining'
                                    : 'Out of stock'}
                            </small>
                            <Link
                                className="w-fit mt-1.5 text-button"
                                to={'/expenses?purchase=' + encodeURIComponent(m.id)}
                                aria-label={'Add purchase for ' + medicineLabel(m)}
                            >
                                Add purchase
                            </Link>
                        </div>
                        <button
                            className="ml-auto icon-button"
                            aria-label={'Edit ' + medicineLabel(m)}
                            onClick={() => open({ type: 'medicine', entity: m })}
                        >
                            <Pencil size={15} />
                        </button>
                    </article>
                ))}
            </div>
            {!matches.length && (
                <Empty>
                    {state.medicines.length
                        ? 'No medicines match your search and filters.'
                        : 'Your cabinet is empty. Add your first medicine to start tracking.'}
                </Empty>
            )}
        </>
    );
}

export function Prescriptions() {
    const { state, open } = useTracker();
    const today = dateKey();
    return (
        <>
            <PageHeading title="Prescriptions" description="Manage medicine courses, quantities and timing.">
                <button className="primary" onClick={() => open({ type: 'plan' })}>
                    <Plus size={16} />
                    New prescription
                </button>
            </PageHeading>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,290px),1fr))] gap-4 items-start">
                {[...state.plans]
                    .sort((a, b) => b.start.localeCompare(a.start))
                    .map((p) => (
                        <article className="min-w-0 wrap-anywhere p-[23px] card detail-card" key={p.id}>
                            <div className="flex items-center gap-2 justify-between row">
                                <span className="inline-flex items-center justify-center shrink-0 rounded-[10px] w-9.5 h-9.5 bg-soft text-accent mini-icon">
                                    <ClipboardList size={21} />
                                </span>
                                <span className="badge">
                                    {today < p.start ? 'Upcoming' : today > p.end ? 'Completed' : 'Active'}
                                </span>
                            </div>
                            <h2>{p.name}</h2>
                            <p>{p.doctor || 'Prescriber unspecified'}</p>
                            <div className="flex items-center gap-2 mt-[15px] mx-0 mb-[5px] text-[12px]">
                                <CalendarDays size={15} />
                                {formatDate(p.start)} – {formatDate(p.end)}
                            </div>
                            <p>
                                {quantityLabel(courseDays(p), 'day')} ·{' '}
                                {quantityLabel(
                                    new Set(p.items.map((item) => item.medicineId)).size,
                                    'medicine',
                                )}
                            </p>
                            <div className="flex flex-wrap items-center gap-3 actions">
                                <button
                                    className="text-button"
                                    onClick={() => open({ type: 'view-plan', entity: p })}
                                >
                                    <Eye size={14} /> View prescription
                                </button>
                                <button
                                    className="text-button"
                                    onClick={() => open({ type: 'plan', entity: p })}
                                >
                                    <Pencil size={14} /> Edit prescription
                                </button>
                            </div>
                        </article>
                    ))}
            </div>
            {!state.plans.length && <Empty>Your prescriptions will appear here.</Empty>}
        </>
    );
}

export function Visits() {
    const { state, update, open } = useTracker();
    return (
        <>
            <PageHeading
                title="Follow-up visits"
                description="Keep appointments and their reminders together."
            >
                <button className="primary" onClick={() => open({ type: 'visit' })}>
                    <Plus size={16} />
                    Add visit
                </button>
            </PageHeading>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,290px),1fr))] gap-4 items-start">
                {[...state.visits]
                    .sort((a, b) => Number(a.done) - Number(b.done) || a.date.localeCompare(b.date))
                    .map((v) => (
                        <article className="min-w-0 wrap-anywhere p-[23px] card detail-card" key={v.id}>
                            <div className="flex items-center gap-2 justify-between row">
                                <div className="inline-flex flex-col items-center justify-center shrink-0 w-[45px] h-12.5 text-[#815923] bg-[#fbefd4] border border-[#edddbb] rounded-[9px] date-tile">
                                    <span className="text-[9px] font-[750] uppercase tracking-[0.09em]">
                                        {formatDate(v.date, { month: 'short' })}
                                    </span>
                                    <b>{Number(v.date.slice(-2))}</b>
                                </div>
                                <span className="badge">
                                    {v.done ? 'Completed' : v.date < dateKey() ? 'Past visit' : 'Upcoming'}
                                </span>
                            </div>
                            <h2>{v.title}</h2>
                            <p>{v.doctor}</p>
                            <strong className="flex items-center gap-2 mt-[15px] mx-0 mb-[5px] text-[12px]">
                                {formatDate(v.date)} · {v.time ? formatTime(v.time) : 'All day'}
                            </strong>
                            <p>
                                Reminder{' '}
                                {v.lead
                                    ? v.lead + (v.lead === 1 ? ' day' : ' days') + ' before'
                                    : 'on visit day'}
                            </p>
                            <div className="flex items-center flex-wrap gap-3 actions">
                                <button
                                    className="text-button"
                                    onClick={() => open({ type: 'view-visit', entity: v })}
                                >
                                    <Eye size={14} /> View visit
                                </button>
                                <button
                                    className="text-button"
                                    onClick={() => open({ type: 'visit', entity: v })}
                                >
                                    <Pencil size={14} />
                                    Edit
                                </button>
                                <button className="text-button" onClick={() => exportVisit(v)}>
                                    <Download size={14} />
                                    Calendar file
                                </button>
                                <button
                                    className="text-button"
                                    onClick={() =>
                                        update((s) => ({
                                            ...s,
                                            visits: s.visits.map((row) =>
                                                row.id === v.id ? { ...row, done: !row.done } : row,
                                            ),
                                        }))
                                    }
                                >
                                    <Check size={14} />
                                    {v.done ? 'Reopen' : 'Complete'}
                                </button>
                            </div>
                        </article>
                    ))}
            </div>
            {!state.visits.length && <Empty>No follow-up visits scheduled.</Empty>}
        </>
    );
}
