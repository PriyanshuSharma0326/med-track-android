import { useEffect, useId, useRef, useState } from 'react';
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { dateKey, formatDate, localDate, offsetDay, validDate } from '../lib/dates';
import FloatingPanel from './floating-panel';

const months = Array.from({ length: 12 }, (_, index) =>
    new Date(2000, index, 1).toLocaleDateString('en-US', { month: 'long' }),
);

export default function DateField({
    id,
    'aria-label': label,
    value,
    onChange,
    min,
    max,
    required = false,
    caption,
    clearable = false,
}) {
    const root = useRef(null);
    const input = useRef(null);
    const trigger = useRef(null);
    const popupId = useId();
    const [open, setOpen] = useState(false);
    const [draft, setDraft] = useState(value || '');
    const [month, setMonth] = useState('');
    const [monthList, setMonthList] = useState(false);
    const today = dateKey();
    const lower = min || '0001-01-01';
    const upper = max || '9999-12-31';
    useEffect(() => setDraft(value || ''), [value]);
    useEffect(() => {
        input.current?.setCustomValidity(
            draft && (!validDate(draft) || draft < lower || draft > upper)
                ? 'Enter a valid date within the allowed range.'
                : '',
        );
    }, [draft, lower, upper]);

    function show() {
        const initial = validDate(value) ? value : today;
        setMonth((initial < lower ? lower : initial > upper ? upper : initial).slice(0, 7));
        setMonthList(false);
        setOpen(true);
    }
    function close(restoreFocus) {
        setOpen(false);
        if (restoreFocus) (caption ? trigger : input).current?.focus({ preventScroll: true });
    }
    function choose(day) {
        setDraft(day);
        close(true);
        onChange(day);
    }
    function type(text) {
        setDraft(text);
        if (validDate(text) && text >= lower && text <= upper) {
            setMonth(text.slice(0, 7));
            onChange(text);
        } else if (!text && clearable) onChange('');
    }
    function moveMonth(delta) {
        const next = localDate(month + '-01');
        next.setMonth(next.getMonth() + delta);
        const key = dateKey(next);
        if (validDate(key)) setMonth(key.slice(0, 7));
    }
    const first = month + '-01';
    const monthNumber = Number(month.slice(5));
    const year = month.slice(0, 4);
    const offset = open ? localDate(first).getDay() : 0;
    const within = (day) => validDate(day) && day >= lower && day <= upper;

    function moveDay(event, day) {
        const delta = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[event.key];
        if (!delta) return;
        event.preventDefault();
        const next = offsetDay(day, delta);
        if (!within(next)) return;
        setMonth(next.slice(0, 7));
        requestAnimationFrame(() => document.getElementById(popupId + next)?.focus());
    }
    const triggerProps = {
        type: 'button',
        ref: trigger,
        'aria-haspopup': 'dialog',
        'aria-expanded': open,
        'aria-controls': open ? popupId : undefined,
        onClick: () => (open ? close(false) : show()),
    };
    return (
        <span ref={root} className={'date-field' + (caption ? ' compact' : '')}>
            {caption ? (
                <button {...triggerProps} id={id} aria-label={label}>
                    <CalendarDays size={15} />
                    {caption}
                </button>
            ) : (
                <>
                    <input
                        ref={input}
                        id={id}
                        aria-label={label}
                        type="text"
                        value={draft}
                        placeholder="YYYY-MM-DD"
                        autoComplete="off"
                        required={required}
                        onClick={() => {
                            if (!open) show();
                        }}
                        onChange={(e) => type(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === 'ArrowDown') {
                                e.preventDefault();
                                show();
                                requestAnimationFrame(() =>
                                    document.getElementById(popupId + (value || today))?.focus(),
                                );
                            }
                            if (open && e.key === 'Enter') {
                                e.preventDefault();
                                if (input.current.reportValidity()) close(true);
                            }
                        }}
                    />
                    <button {...triggerProps} aria-label={'Open calendar' + (label ? ' for ' + label : '')}>
                        <CalendarDays size={16} />
                    </button>
                </>
            )}
            {open && (
                <FloatingPanel
                    anchor={root}
                    width={292}
                    maxHeight={365}
                    onDismiss={close}
                    id={popupId}
                    className="rounded-xl p-3 bg-surface border border-line shadow-[0_8px_24px_#142d1b25]"
                    role="dialog"
                    aria-label="Choose date"
                >
                    <div className="flex items-center justify-between gap-2 mb-3">
                        <button
                            className="inline-flex justify-center items-center gap-1.5 rounded-[7px] min-h-7.5 py-1 px-1.5 hover:bg-soft"
                            type="button"
                            aria-label="Previous month"
                            disabled={month <= lower.slice(0, 7)}
                            onClick={() => moveMonth(-1)}
                        >
                            <ChevronLeft size={16} />
                        </button>
                        <button
                            type="button"
                            className="font-bold inline-flex justify-center items-center gap-1.5 rounded-[7px] min-h-7.5 py-1 px-1.5 hover:bg-soft"
                            aria-expanded={monthList}
                            onClick={() => setMonthList(!monthList)}
                        >
                            {months[monthNumber - 1]} {Number(year)}
                            <ChevronDown size={14} />
                        </button>
                        <button
                            className="inline-flex justify-center items-center gap-1.5 rounded-[7px] min-h-7.5 py-1 px-1.5 hover:bg-soft"
                            type="button"
                            aria-label="Next month"
                            disabled={month >= upper.slice(0, 7)}
                            onClick={() => moveMonth(1)}
                        >
                            <ChevronRight size={16} />
                        </button>
                    </div>
                    {monthList ? (
                        <>
                            <label className="flex items-center justify-between gap-2 mb-2 text-[13px]">
                                Year{' '}
                                <input
                                    className="max-w-24"
                                    key={year}
                                    type="number"
                                    min={Number(lower.slice(0, 4))}
                                    max={Number(upper.slice(0, 4))}
                                    defaultValue={Number(year)}
                                    onBlur={(e) => {
                                        const n = Number(e.target.value);
                                        if (
                                            !Number.isInteger(n) ||
                                            n < Number(lower.slice(0, 4)) ||
                                            n > Number(upper.slice(0, 4))
                                        ) {
                                            e.target.value = Number(year);
                                            return;
                                        }
                                        const next = String(n).padStart(4, '0') + month.slice(4);
                                        setMonth(
                                            next < lower.slice(0, 7)
                                                ? lower.slice(0, 7)
                                                : next > upper.slice(0, 7)
                                                  ? upper.slice(0, 7)
                                                  : next,
                                        );
                                    }}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                            e.preventDefault();
                                            e.target.blur();
                                        }
                                    }}
                                />
                            </label>
                            <div className="grid grid-cols-[repeat(3,1fr)] gap-1">
                                {months.map((name, index) => {
                                    const next = year + '-' + String(index + 1).padStart(2, '0');
                                    return (
                                        <button
                                            className="inline-flex justify-center items-center gap-1.5 rounded-[7px] min-h-7.5 py-1 px-1.5 hover:bg-soft"
                                            type="button"
                                            key={name}
                                            disabled={next < lower.slice(0, 7) || next > upper.slice(0, 7)}
                                            onClick={() => {
                                                setMonth(next);
                                                setMonthList(false);
                                            }}
                                        >
                                            {name.slice(0, 3)}
                                        </button>
                                    );
                                })}
                            </div>
                        </>
                    ) : (
                        <div className="grid grid-cols-7 text-center gap-y-[3px]">
                            {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => (
                                <span key={d} className="text-[10px] font-bold text-muted pb-[5px]">
                                    {d}
                                </span>
                            ))}
                            {Array.from({ length: 42 }, (_, i) => {
                                const day = offsetDay(first, i - offset);
                                if (!validDate(day)) return <span key={i} />;
                                return (
                                    <button
                                        type="button"
                                        key={day}
                                        id={popupId + day}
                                        disabled={!within(day)}
                                        aria-label={formatDate(day)}
                                        aria-pressed={value === day}
                                        className={[
                                            'day',
                                            day.slice(0, 7) !== month && 'outside',
                                            day === value && 'selected',
                                            day === today && 'is-today',
                                        ]
                                            .filter(Boolean)
                                            .join(' ')}
                                        onClick={() => choose(day)}
                                        onKeyDown={(e) => moveDay(e, day)}
                                    >
                                        {Number(day.slice(-2))}
                                    </button>
                                );
                            })}
                        </div>
                    )}
                    <div className="flex items-center gap-2 justify-end border-t border-t-line pt-2 mt-2">
                        {clearable && (
                            <button
                                type="button"
                                className="text-button py-1 px-1.5"
                                onClick={() => choose('')}
                            >
                                Clear
                            </button>
                        )}
                        <button
                            type="button"
                            className="text-button py-1 px-1.5"
                            disabled={!within(today)}
                            onClick={() => choose(today)}
                        >
                            Today
                        </button>
                    </div>
                </FloatingPanel>
            )}
        </span>
    );
}
