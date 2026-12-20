import DateField from './date-field';
import { useState } from 'react';
import { CalendarDays, RotateCcw } from 'lucide-react';
import { useTracker } from '../context/tracker-context';
import { dateKey, formatDate, localDate, offsetDay, validDate } from '../lib/dates';
import { scheduleFor } from '../lib/tracker';
import { Stepper } from './ui';

export default function Calendar({ large = false, onSelect }) {
    const { state, date, setDate } = useTracker();
    const [month, setMonth] = useState(date.slice(0, 7));
    const first = month + '-01';
    const start = offsetDay(first, -localDate(first).getDay());
    const today = dateKey();

    function move(delta) {
        const next = localDate(first);
        next.setMonth(next.getMonth() + delta);
        if (validDate(dateKey(next))) setMonth(dateKey(next).slice(0, 7));
    }

    function select(value) {
        if (!validDate(value)) return;
        setDate(value);
        setMonth(value.slice(0, 7));
        onSelect?.(value);
    }

    return (
        <section
            className={'p-4.5 compact-layout:p-[15px] card ' + (large ? 'max-w-[820px] large-calendar' : '')}
        >
            <div className="flex items-center justify-between gap-2 card-heading">
                <div className="flex items-center gap-[9px] panel-title">
                    <CalendarDays size={18} />
                    <h2>Calendar</h2>
                </div>
                <button className="text-button" onClick={() => select(today)}>
                    Today
                    <RotateCcw size={12} />
                </button>
            </div>
            <div className="flex items-center justify-between gap-2 mt-5 mx-0 mb-3">
                <strong className="font-display text-[14px] font-[750] tracking-[-0.03em]">
                    {formatDate(first, { month: 'long', year: 'numeric' })}
                </strong>
                <Stepper label="month" previous={() => move(-1)} next={() => move(1)} />
            </div>
            <div className="grid grid-cols-7 text-center gap-y-[3px]">
                {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((day, index) => (
                    <span key={index} className="text-[10px] font-bold text-muted pb-[5px]">
                        {day}
                    </span>
                ))}
                {Array.from({ length: 42 }, (_, index) => {
                    const key = offsetDay(start, index);
                    const scheduled = scheduleFor(state, key).length > 0;
                    const visit = state.visits.some((v) => v.date === key && !v.done);
                    return (
                        <button
                            key={key}
                            aria-label={
                                formatDate(key) +
                                (scheduled ? ', scheduled doses' : '') +
                                (visit ? ', follow-up visit' : '')
                            }
                            aria-pressed={date === key}
                            className={[
                                'day',
                                key.slice(0, 7) !== month && 'outside',
                                date === key && 'selected',
                                key === today && 'is-today',
                            ]
                                .filter(Boolean)
                                .join(' ')}
                            onClick={() => select(key)}
                        >
                            {localDate(key).getDate()}
                            <span className="absolute bottom-0.5 inset-x-0 flex justify-center gap-0.5 dots">
                                {scheduled && <i className={key === today ? 'today' : ''} />}
                                {visit && <i className="amber" />}
                            </span>
                        </button>
                    );
                })}
            </div>
            <div className="flex items-center gap-[15px] pt-[13px] mt-3 border-t border-t-line text-[10px] text-muted legend">
                <span>
                    <i className="today" />
                    Today
                </span>
                <span>
                    <i />
                    Scheduled
                </span>
                <span>
                    <i className="amber" />
                    Follow-up
                </span>
            </div>
            {large && (
                <label className="flex items-center gap-3 mt-5 text-muted">
                    Jump to date
                    <DateField value={date} onChange={select} />
                </label>
            )}
        </section>
    );
}
