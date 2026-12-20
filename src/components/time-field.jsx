import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { Clock3 } from 'lucide-react';
import FloatingPanel from './floating-panel';

const digits = (number) => String(number).padStart(2, '0');

function TimeColumn({ label, count, value, onChange }) {
    const list = useRef(null);
    useLayoutEffect(() => {
        const container = list.current;
        const row = container.querySelector('[aria-checked="true"]');
        if (
            row &&
            (row.offsetTop < container.scrollTop ||
                row.offsetTop + row.offsetHeight > container.scrollTop + container.clientHeight)
        ) {
            container.scrollTop = row.offsetTop - (container.clientHeight - row.offsetHeight) / 2;
        }
    }, [value]);
    return (
        <fieldset className="time-column">
            <legend>{label}</legend>
            <div
                className="relative overflow-y-auto max-h-37.5 overscroll-contain time-options"
                role="radiogroup"
                aria-label={label}
                ref={list}
                onKeyDown={(event) => {
                    const next = {
                        ArrowDown: (value + 1) % count,
                        ArrowRight: (value + 1) % count,
                        ArrowUp: (value + count - 1) % count,
                        ArrowLeft: (value + count - 1) % count,
                        Home: 0,
                        End: count - 1,
                    }[event.key];
                    if (next === undefined) return;
                    event.preventDefault();
                    onChange(next);
                    list.current.children[next].focus();
                }}
            >
                {Array.from({ length: count }, (_, n) => (
                    <button
                        className="w-full block p-[5px] text-center rounded-md tabular-nums focus-visible:shadow-[inset_0_0_0_2px_var(--accent)]"
                        type="button"
                        key={n}
                        role="radio"
                        aria-checked={value === n}
                        tabIndex={value === n ? 0 : -1}
                        onClick={() => onChange(n)}
                        aria-label={label + ' ' + digits(n)}
                    >
                        {digits(n)}
                    </button>
                ))}
            </div>
        </fieldset>
    );
}

export default function TimeField({ id, value, onChange, clearable = false }) {
    const trigger = useRef(null);
    const popupId = useId();
    const [open, setOpen] = useState(false);
    const [hour, setHour] = useState(0);
    const [minute, setMinute] = useState(0);

    useEffect(() => {
        if (open)
            document
                .getElementById(popupId)
                ?.querySelector('[aria-checked="true"]')
                ?.focus({ preventScroll: true });
    }, [open, popupId]);

    function show() {
        const now = new Date();
        const [h, m] = value ? value.split(':').map(Number) : [now.getHours(), now.getMinutes()];
        setHour(h);
        setMinute(m);
        setOpen(true);
    }
    function close(restoreFocus) {
        setOpen(false);
        if (restoreFocus) trigger.current?.focus({ preventScroll: true });
    }
    function apply(next) {
        onChange(next);
        close(true);
    }

    return (
        <>
            <button
                ref={trigger}
                id={id}
                type="button"
                className="dropdown-trigger time-trigger"
                aria-haspopup="dialog"
                aria-controls={open ? popupId : undefined}
                aria-expanded={open}
                onClick={() => (open ? close(true) : show())}
            >
                {value || 'Select time'}
                <Clock3 size={15} />
            </button>
            {open && (
                <FloatingPanel
                    anchor={trigger}
                    width={218}
                    onDismiss={close}
                    role="dialog"
                    aria-label="Choose time"
                    id={popupId}
                    className="rounded-xl p-3 bg-surface border border-line shadow-[0_8px_24px_#142d1b25] time-panel"
                >
                    <div className="grid grid-cols-[1fr_1fr] gap-2">
                        <TimeColumn label="Hour" count={24} value={hour} onChange={setHour} />
                        <TimeColumn label="Minute" count={60} value={minute} onChange={setMinute} />
                    </div>
                    <div className="flex items-center gap-2 justify-end border-t border-t-line pt-2 mt-2">
                        {clearable && (
                            <button
                                type="button"
                                className="text-button py-1 px-1.5"
                                onClick={() => apply('')}
                            >
                                Clear
                            </button>
                        )}
                        <button
                            type="button"
                            className="primary py-1 px-1.5"
                            onClick={() => apply(digits(hour) + ':' + digits(minute))}
                        >
                            Set time
                        </button>
                    </div>
                </FloatingPanel>
            )}
        </>
    );
}
