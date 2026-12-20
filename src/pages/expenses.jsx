import DateField from '../components/date-field';
import { Fragment, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
    Banknote,
    Download,
    Hospital,
    Pencil,
    Pill,
    Plus,
    ScanLine,
    Search,
    TestTube,
    Wallet,
} from 'lucide-react';
import SummaryBanner from '../components/summary-banner';
import { useTracker } from '../context/tracker-context';
import { dateKey, formatDate, validDate } from '../lib/dates';
import {
    expenseCategory,
    hospitalTypes,
    money,
    periodRange,
    shiftPeriod,
    spendingReport,
} from '../lib/expenses';
import { medicineLabel, quantityLabel } from '../lib/tracker';
import { Empty, PageHeading, Stepper } from '../components/ui';
import Dropdown from '../components/dropdown';
import ExpenseEditor from '../components/expense-editor';

import { Trend, Breakdown } from '../components/expense-charts';
const shortDate = (key) => formatDate(key, { day: 'numeric', month: 'short' });

export default function Expenses() {
    const { state, date } = useTracker();
    const [params, setParams] = useSearchParams();
    const purchase = state.medicines.find((m) => m.id === params.get('purchase'));
    const [period, setPeriod] = useState('Month');
    const [anchor, setAnchor] = useState(() => (purchase ? dateKey() : date));
    const [custom, setCustom] = useState(() => periodRange('Month', date));
    const [editor, setEditor] = useState(null);
    function closeEditor() {
        setEditor(null);
        if (params.has('purchase'))
            setParams(
                (current) => {
                    const next = new URLSearchParams(current);
                    next.delete('purchase');
                    return next;
                },
                { replace: true },
            );
    }
    const range = period === 'Custom' ? custom : periodRange(period, anchor);
    const valid = validDate(range.start) && validDate(range.end) && range.start <= range.end;
    const report = useMemo(
        () => (valid ? spendingReport(state.expenses, { start: range.start, end: range.end }) : null),
        [state.expenses, valid, range.start, range.end],
    );
    const periodLabel =
        period === 'Week'
            ? shortDate(range.start) + ' – ' + formatDate(range.end)
            : formatDate(
                  anchor,
                  period === 'Month' ? { month: 'long', year: 'numeric' } : { year: 'numeric' },
              );
    function move(direction) {
        const next = shiftPeriod(period, anchor, direction);
        if (validDate(next)) setAnchor(next);
    }
    return (
        <>
            <PageHeading title="Expenses" description="Your medicine purchases and hospital spending.">
                <button className="primary" onClick={() => setEditor({})}>
                    <Plus size={16} />
                    Add expense
                </button>
            </PageHeading>
            <div className="flex items-center justify-between flex-wrap gap-2.5 pb-4.5 expense-filters">
                <div
                    className="flex flex-wrap gap-2 mt-[15px] mx-0 mb-[17px] small-phone:gap-[5px] filters"
                    aria-label="Expense period"
                >
                    {['Week', 'Month', 'Year', 'Custom'].map((p) => (
                        <button
                            key={p}
                            aria-pressed={p === period}
                            onClick={() => {
                                if (p === 'Custom' && period !== 'Custom') setCustom(range);
                                setPeriod(p);
                            }}
                        >
                            {p === 'Custom' ? 'Date range' : p}
                        </button>
                    ))}
                </div>
                {period === 'Custom' ? (
                    <div className="flex items-center justify-between flex-wrap gap-2.5 range-inputs">
                        {['start', 'end'].map((key) => (
                            <label key={key}>
                                {key === 'start' ? 'From' : 'Through'}{' '}
                                <DateField
                                    value={custom[key]}
                                    onChange={(day) => setCustom({ ...custom, [key]: day })}
                                />
                            </label>
                        ))}
                    </div>
                ) : (
                    <div className="flex items-center gap-2 row">
                        <DateField
                            aria-label="Expense period date"
                            value={anchor}
                            caption={periodLabel}
                            onChange={setAnchor}
                        />
                        <Stepper
                            label={period.toLowerCase()}
                            previous={() => move(-1)}
                            next={() => move(1)}
                        />
                    </div>
                )}
            </div>
            {report ? (
                <Fragment key={range.start + '/' + range.end}>
                    <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-4.5 stack-charts:grid-cols-1 stack-charts:gap-[13px]">
                        <SummaryBanner
                            icon={Wallet}
                            label="Total spending"
                            title={money(report.total)}
                            image="/expenses-banner.webp"
                        >
                            <p className="text-xs text-white/85">
                                {report.rows.length} {report.rows.length === 1 ? 'expense' : 'expenses'} ·{' '}
                                {period === 'Custom'
                                    ? formatDate(range.start) + ' – ' + formatDate(range.end)
                                    : periodLabel}
                            </p>
                        </SummaryBanner>
                        <Breakdown report={report} />
                        <div className="col-span-full min-w-0">
                            <Trend report={report} />
                        </div>
                    </div>
                    <ExpenseHistory
                        report={report}
                        range={range}
                        onEdit={(entity) => setEditor({ entity })}
                    />
                </Fragment>
            ) : (
                <p className="text-[#aa3535]" role="alert">
                    Select a start date and an end date on or after it.
                </p>
            )}
            {(editor || purchase) && (
                <ExpenseEditor
                    entity={editor?.entity}
                    medicineId={purchase?.id}
                    date={valid && (anchor < range.start || anchor > range.end) ? range.start : anchor}
                    close={closeEditor}
                />
            )}
        </>
    );
}

const expenseTypes = [
    { value: 'All', label: 'All expense types' },
    { value: 'Medicines', label: 'Medicine purchase' },
    ...hospitalTypes.map((value) => ({ value, label: 'Hospital · ' + value })),
];
const expenseColors = { Visit: 'sky', Test: 'rose', Scan: 'slate', Miscellaneous: 'lilac' };

function ExpenseIcon({ expense }) {
    if (expense.kind === 'medicine') return <Pill size={19} />;
    const icons = { Visit: Hospital, Test: TestTube, Scan: ScanLine, Miscellaneous: Banknote };
    const Icon = icons[expense.subtype] || Hospital;
    return <Icon size={19} />;
}

function ExpenseHistory({ report, range, onEdit }) {
    const { state, toast } = useTracker();
    const [search, setSearch] = useState('');
    const [type, setType] = useState('All');
    const [selectedPage, setPage] = useState(1);
    const [exporting, setExporting] = useState(false);
    const medicines = new Map(state.medicines.map((m) => [m.id, m]));
    const query = search.trim().toLowerCase();
    const matches = report.rows.filter((expense) => {
        const category = expenseCategory(expense);
        if (type !== 'All' && type !== category) return false;
        if (!query) return true;
        return [
            expense.note,
            expense.kind === 'medicine' ? 'Medicine purchase' : 'Hospital',
            category,
            expense.date,
            formatDate(expense.date),
            money(expense.amount),
            ...expense.items.map((item) => medicineLabel(medicines.get(item.medicineId))),
        ]
            .join(' ')
            .toLowerCase()
            .includes(query);
    });
    const pages = Math.ceil(matches.length / 10);
    const page = Math.min(selectedPage, pages || 1);
    async function exportLog() {
        setExporting(true);
        try {
            const { downloadExpenseLog } = await import('../lib/spreadsheets');
            await downloadExpenseLog(spendingReport(matches, range), range, medicines);
        } catch {
            toast('Could not download the expense log. Please try again.');
        } finally {
            setExporting(false);
        }
    }
    return (
        <>
            <div className="flex flex-wrap items-center justify-between gap-2 mt-6.5 mx-0 mb-[15px] schedule-heading">
                <div className="flex items-center gap-[9px] panel-title">
                    <h2>Expense history</h2>
                    <span className="count">{matches.length}</span>
                </div>
                <button type="button" className="secondary" disabled={exporting} onClick={exportLog}>
                    <Download size={15} />
                    {exporting ? 'Preparing spreadsheet…' : 'Download expense log (.xlsx)'}
                </button>
            </div>
            <div className="mb-3 flex flex-wrap items-end gap-3">
                <label className="flex min-w-0 flex-[2_1_200px] items-center gap-2 rounded-lg border border-line bg-surface pl-3 text-muted search-box">
                    <Search size={16} />
                    <input
                        type="search"
                        aria-label="Search expenses"
                        placeholder="Search expenses"
                        value={search}
                        onChange={(e) => {
                            setSearch(e.target.value);
                            setPage(1);
                        }}
                    />
                </label>
                <div className="min-w-0 flex-[1_1_160px]">
                    <Dropdown
                        label="Filter by expense type"
                        value={type}
                        options={expenseTypes}
                        onChange={(value) => {
                            setType(value);
                            setPage(1);
                        }}
                    />
                </div>
            </div>
            {matches.length ? (
                <section className="overflow-hidden card">
                    {matches.slice((page - 1) * 10, page * 10).map((expense) => (
                        <article key={expense.id} className="expense-row">
                            <button
                                className="flex items-center gap-3 p-4 w-full text-left hover:bg-subtle stack-charts:gap-2 stack-charts:p-3"
                                onClick={() => onEdit(expense)}
                                aria-label={`Edit ${expense.note || expenseCategory(expense)} expense for ${money(expense.amount)} on ${formatDate(expense.date)}`}
                            >
                                <span
                                    className={
                                        'inline-flex items-center justify-center shrink-0 rounded-[10px] w-9 h-9 ' +
                                        (expense.kind === 'medicine' ? 'sage' : expenseColors[expense.subtype])
                                    }
                                >
                                    <ExpenseIcon expense={expense} />
                                </span>
                                <span className="grid gap-[3px] min-w-0 wrap-anywhere">
                                    <strong>
                                        {expense.note ||
                                            (expense.kind === 'medicine'
                                                ? 'Medicine purchase'
                                                : 'Hospital · ' + expense.subtype)}
                                    </strong>
                                    <small className="text-[12px]">
                                        {formatDate(expense.date)} · {expenseCategory(expense)}
                                    </small>
                                </span>
                                <strong className="ml-auto">{money(expense.amount)}</strong>
                                <Pencil size={14} className="shrink-0 text-muted" />
                            </button>
                            {expense.items.length > 0 && (
                                <details className="pb-3 pl-16 pr-4 stack-charts:pl-14">
                                    <summary className="w-fit text-xs font-semibold text-accent">
                                        {expense.items.length}{' '}
                                        {expense.items.length === 1 ? 'purchase line' : 'purchase lines'}
                                    </summary>
                                    <ul className="mt-2 grid gap-1.5 text-xs text-muted">
                                        {expense.items.map((item, i) => {
                                            const medicine = medicines.get(item.medicineId);
                                            return (
                                                <li className="wrap-anywhere" key={i}>
                                                    {medicineLabel(medicine)} · {item.packets} ×{' '}
                                                    {quantityLabel(item.perPacket, medicine.form)}
                                                </li>
                                            );
                                        })}
                                    </ul>
                                </details>
                            )}
                        </article>
                    ))}
                </section>
            ) : (
                <Empty>
                    {report.rows.length
                        ? 'No expenses match your search and type.'
                        : 'No expenses recorded for this period.'}
                </Empty>
            )}
            {pages > 1 && (
                <nav
                    aria-label="Expense history pages"
                    className="mt-3 flex flex-wrap items-center justify-between gap-2"
                >
                    <button className="secondary" disabled={page === 1} onClick={() => setPage(page - 1)}>
                        Previous
                    </button>
                    <span aria-live="polite" className="text-xs text-muted">
                        Page {page} of {pages}
                    </span>
                    <button className="secondary" disabled={page === pages} onClick={() => setPage(page + 1)}>
                        Next
                    </button>
                </nav>
            )}
        </>
    );
}
