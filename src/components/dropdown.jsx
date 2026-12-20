import { useEffect, useId, useRef, useState } from 'react';
import FloatingPanel from './floating-panel';
import { Check, ChevronDown } from 'lucide-react';

export default function Dropdown({
    id,
    label,
    value,
    options,
    onChange,
    placeholder = 'Choose an option',
    disabled = false,
}) {
    const listId = useId();
    const trigger = useRef(null);
    const root = useRef(null);
    const search = useRef({ prefix: '', time: 0 });
    const [open, setOpen] = useState(false);
    const [active, setActive] = useState(0);
    const choices = options.map((option) =>
        typeof option === 'string' ? { value: option, label: option } : option,
    );
    const selected = choices.findIndex((option) => option.value === value);

    useEffect(() => {
        if (!open) return;
        const option = document.getElementById(listId + '-' + active);
        const list = option?.parentElement;
        if (!list) return;
        if (option.offsetTop < list.scrollTop) list.scrollTop = option.offsetTop;
        else if (option.offsetTop + option.offsetHeight > list.scrollTop + list.clientHeight)
            list.scrollTop = option.offsetTop + option.offsetHeight - list.clientHeight;
    }, [open, active, listId]);

    function show() {
        setActive(Math.max(selected, 0));
        setOpen(true);
    }

    function choose(index) {
        if (choices[index]) onChange(choices[index].value);
        setOpen(false);
        trigger.current?.focus();
    }

    function navigate(event) {
        if (event.key === 'Tab') return setOpen(false);
        if (event.key === 'Escape' && open) {
            event.stopPropagation();
            event.preventDefault();
            return setOpen(false);
        }
        if (['Enter', ' '].includes(event.key)) {
            event.preventDefault();
            return open ? choose(active) : show();
        }
        if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
            event.preventDefault();
            setOpen(true);
            if (event.key === 'Home') setActive(0);
            else if (event.key === 'End') setActive(choices.length - 1);
            else if (!open) setActive(Math.max(selected, 0));
            else
                setActive(
                    Math.max(0, Math.min(choices.length - 1, active + (event.key === 'ArrowDown' ? 1 : -1))),
                );
        } else if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
            const now = Date.now();
            const prefix =
                (now - search.current.time < 600 ? search.current.prefix : '') + event.key.toLowerCase();
            search.current = { prefix, time: now };
            const index = choices.findIndex((option) => option.label.toLowerCase().startsWith(prefix));
            if (index >= 0) {
                setOpen(true);
                setActive(index);
            }
        }
    }

    return (
        <div className="relative min-w-0" ref={root}>
            <button
                type="button"
                role="combobox"
                className="dropdown-trigger"
                ref={trigger}
                id={id}
                aria-label={label}
                aria-expanded={open}
                aria-controls={listId}
                aria-haspopup="listbox"
                disabled={disabled || !choices.length}
                aria-activedescendant={open ? listId + '-' + active : undefined}
                onKeyDown={navigate}
                onClick={() => (open ? setOpen(false) : show())}
            >
                <span className="overflow-hidden text-ellipsis whitespace-nowrap">
                    {choices[selected]?.label || placeholder}
                </span>
                <ChevronDown size={15} />
            </button>
            {open && (
                <FloatingPanel
                    anchor={root}
                    maxHeight={300}
                    onDismiss={() => setOpen(false)}
                    className="absolute top-[calc(100%_+_4px)] inset-x-0 z-5 p-1 rounded-[9px] border border-line bg-surface text-ink overflow-y-auto max-h-[190px] shadow-[0_6px_20px_#142d1b25] dropdown-menu"
                    role="listbox"
                    aria-label={label || 'Options'}
                    id={listId}
                >
                    {choices.map((option, index) => (
                        <div
                            role="option"
                            id={listId + '-' + index}
                            key={option.value}
                            aria-selected={index === selected}
                            className={active === index ? 'focused' : ''}
                            onPointerMove={() => setActive(index)}
                            onMouseDown={(event) => event.preventDefault()}
                            onClick={() => choose(index)}
                        >
                            {option.label}
                            {index === selected && <Check size={15} />}
                        </div>
                    ))}
                </FloatingPanel>
            )}
        </div>
    );
}
