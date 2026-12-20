import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ChartNoAxesColumn, CircleDollarSign, ReceiptText } from 'lucide-react';
import { categories, money } from '../lib/expenses';
import { formatDate } from '../lib/dates';
import FloatingPanel from './floating-panel';

const palette = ['#4b795b', '#d29a57', '#7e8fb9', '#ac82a3', '#78a5a3'];

function useChartTooltip() {
    const [tip, setTip] = useState(null);
    const id = useId();
    const element = tip?.element;
    const anchor = useMemo(() => ({ current: element }), [element]);
    function bind(key, label, detail) {
        function show(event) {
            setTip({ key, element: event.currentTarget, label, detail });
        }
        return {
            'aria-label': label + ', ' + detail,
            'aria-describedby': tip?.key === key ? id : undefined,
            onPointerEnter: (event) => {
                if (event.pointerType !== 'touch') show(event);
            },
            onPointerLeave: (event) => {
                if (event.pointerType !== 'touch') setTip(null);
            },
            onFocus: show,
            onBlur: () => setTip(null),
            onClick: show,
        };
    }
    const tooltip = tip && (
        <FloatingPanel
            key={tip.key}
            anchor={anchor}
            width={178}
            id={id}
            role="tooltip"
            className="py-2.5 px-3 text-ink bg-surface border border-line rounded-lg shadow-[0_5px_16px_#18332526] text-[12px] pointer-events-none chart-tooltip"
            onDismiss={() => setTip(null)}
        >
            <strong>{tip.label}</strong>
            <span>{tip.detail}</span>
        </FloatingPanel>
    );
    return { bind, tooltip };
}

function DateAxis({ buckets }) {
    const axis = useRef(null);
    const [width, setWidth] = useState(300);
    useLayoutEffect(() => {
        const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
        observer.observe(axis.current);
        return () => observer.disconnect();
    }, []);
    const count = Math.min(buckets.length, Math.max(2, Math.min(8, Math.floor(width / 60))));
    return (
        <div
            ref={axis}
            className="text-muted grid gap-0.5 mt-[7px] text-[10px] chart-axis"
            style={{ gridTemplateColumns: 'repeat(' + buckets.length + ', minmax(0, 1fr))' }}
        >
            {Array.from({ length: count }, (_, i) => {
                const index = count === 1 ? 0 : Math.round((i * (buckets.length - 1)) / (count - 1));
                return (
                    <span
                        className="justify-self-center whitespace-nowrap"
                        key={index}
                        style={{ gridColumn: index + 1 }}
                    >
                        {buckets[index].label}
                    </span>
                );
            })}
        </div>
    );
}

export function Trend({ report }) {
    const { bind, tooltip } = useChartTooltip();
    const max = Math.max(1, ...report.buckets.map((b) => b.amount));
    return (
        <section className="min-w-0 p-[21px] stack-charts:p-[17px] card expense-chart">
            <div className="flex items-center gap-[9px] panel-title">
                <ChartNoAxesColumn size={18} />
                <h2>Spending over time</h2>
            </div>
            <div
                className="flex gap-0.5 items-stretch h-22 mt-[17px] border-b border-b-line trend-bars"
                aria-label="Spending by date"
            >
                {report.buckets.map((b) => {
                    const label =
                        b.start === b.end
                            ? formatDate(b.start)
                            : formatDate(b.start) + ' – ' + formatDate(b.end);
                    return (
                        <button
                            className="flex-1 min-w-0 flex justify-center items-end hover:bg-soft focus-visible:bg-soft"
                            type="button"
                            key={b.start}
                            {...bind(b.start, label, money(b.amount))}
                        >
                            <span
                                style={{
                                    height: b.amount ? Math.max(2, (100 * b.amount) / max) + '%' : '0%',
                                }}
                            />
                        </button>
                    );
                })}
            </div>
            <DateAxis buckets={report.buckets} />
            {tooltip}
        </section>
    );
}

function ringPoint(fraction) {
    const radians = fraction * Math.PI * 2 - Math.PI / 2;
    return [50 + 41 * Math.cos(radians), 50 + 41 * Math.sin(radians)].join(' ');
}

export function Breakdown({ report }) {
    const { bind, tooltip } = useChartTooltip();
    const [selected, setSelected] = useState(null);
    const toggleSelected = (category) =>
        setSelected((current) => (current === category ? null : category));
    let sum = 0;
    const detail = (amount) =>
        money(amount) +
        ' · ' +
        (report.total
            ? ((100 * amount) / report.total).toLocaleString('en-IN', { maximumFractionDigits: 1 })
            : '0') +
        '%';
    return (
        <section className="min-w-0 p-[21px] stack-charts:p-[17px] card expense-chart">
            <div className="flex items-center gap-[9px] panel-title">
                <CircleDollarSign size={18} />
                <h2>By category</h2>
            </div>
            <div className="flex gap-4.5 flex-wrap items-center justify-center mt-6.5 stack-charts:mt-[17px]">
                <div className="flex-none w-[clamp(74px,8vw,113px)] stack-charts:w-[clamp(100px,22vw,140px)] aspect-square rounded-full grid place-items-center relative expense-pie">
                    <svg viewBox="-6 -6 112 112" role="group" aria-label="Spending by category">
                        <circle cx="50" cy="50" r="41" fill="none" stroke="var(--line)" strokeWidth="17" />
                        {categories.map((category, i) => {
                            const amount = report.breakdown[category];
                            if (!amount) return null;
                            const start = sum / report.total;
                            sum += amount;
                            const end = sum / report.total;
                            const props = {
                                ...bind('slice-' + category, category, detail(amount)),
                                role: 'button',
                                tabIndex: 0,
                                'aria-pressed': selected === category,
                                fill: 'none',
                                stroke: palette[i],
                                strokeWidth: selected === category ? 23 : 17,
                                className: selected === category ? 'selected-slice' : '',
                                onClick: (event) => {
                                    bind('slice-' + category, category, detail(amount)).onClick(event);
                                    toggleSelected(category);
                                },
                                onKeyDown: (event) => {
                                    if (event.key === 'Enter' || event.key === ' ') {
                                        event.preventDefault();
                                        bind('slice-' + category, category, detail(amount)).onClick(event);
                                        toggleSelected(category);
                                    }
                                },
                            };
                            if (amount === report.total)
                                return <circle key={category} cx="50" cy="50" r="41" {...props} />;
                            return (
                                <path
                                    key={category}
                                    d={
                                        'M ' +
                                        ringPoint(start) +
                                        ' A 41 41 0 ' +
                                        (end - start > 0.5 ? 1 : 0) +
                                        ' 1 ' +
                                        ringPoint(end)
                                    }
                                    {...props}
                                />
                            );
                        })}
                    </svg>
                    <ReceiptText className="pie-icon" size={22} />
                </div>
                <ul className="text-[12px] text-muted flex-[1_1_136px] grid gap-2">
                    {categories.map((category, i) => (
                        <li key={category}>
                            <button
                                className="w-full text-left flex items-center gap-[7px] rounded-md px-1 py-0.5 aria-pressed:bg-soft"
                                type="button"
                                aria-pressed={selected === category}
                                {...bind('legend-' + category, category, detail(report.breakdown[category]))}
                                onClick={(event) => {
                                    bind(
                                        'legend-' + category,
                                        category,
                                        detail(report.breakdown[category]),
                                    ).onClick(event);
                                    toggleSelected(category);
                                }}
                            >
                                <i className="w-2 h-2 rounded-full" style={{ background: palette[i] }} />
                                <span>{category}</span>
                                <strong className="ml-auto text-ink">
                                    {money(report.breakdown[category])}
                                </strong>
                            </button>
                        </li>
                    ))}
                </ul>
            </div>
            {tooltip}
        </section>
    );
}
