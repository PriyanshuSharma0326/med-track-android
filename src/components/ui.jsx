import { useEffect, useRef } from 'react';
import {
    X,
    Pill,
    CircleSlash,
    Droplet,
    Beaker,
    Package,
    createLucideIcon,
    Sun,
    Sunrise,
    Moon,
    ChevronLeft,
    ChevronRight,
} from 'lucide-react';

export const slotIcons = { morning: Sunrise, afternoon: Sun, evening: Moon };

const Sachet = createLucideIcon('Sachet', [
    ['path', { d: 'M5 3h14l-1 4v10l1 4H5l1-4V7z M6 7h12 M6 17h12', key: 'packet' }],
]);
const Inhaler = createLucideIcon('Inhaler', [
    ['path', { d: 'M7 7V3h7v4 M6 7h9v8l5-1 1 5-8 2H6z M7 10h4', key: 'inhaler' }],
]);
const formIcons = {
    Tablet: CircleSlash,
    Capsule: Pill,
    Sachet,
    Drop: Droplet,
    mL: Beaker,
    Puff: Inhaler,
    Unit: Package,
};

export function MedicineIcon({ color = 'sage', form }) {
    const Icon = formIcons[form] || Package;
    return (
        <span
            aria-hidden="true"
            className={'inline-flex items-center justify-center shrink-0 rounded-[10px] size-9 ' + color}
        >
            <Icon size={22} strokeWidth={1.65} />
        </span>
    );
}

export function DoseInstruction({ note }) {
    const text = note?.trim();
    if (!text) return null;
    return (
        <span className="mt-0.5 block whitespace-pre-line wrap-anywhere text-[0.9em] text-accent">
            {text.startsWith('(') && text.endsWith(')') ? text : `(${text})`}
        </span>
    );
}

export function PageHeading({ title, description, children, className = '' }) {
    return (
        <div
            className={`flex items-center justify-between gap-4 mb-6.5 phone:items-start phone:gap-2.5 phone:mb-4.5 small-phone:flex-wrap page-heading ${className}`}
        >
            <div>
                <h1>{title}</h1>
                <p>{description}</p>
            </div>
            {children}
        </div>
    );
}

export function Stepper({ previous, next, label }) {
    return (
        <div className="flex items-center gap-1 stepper">
            <button type="button" aria-label={'Previous ' + label} onClick={previous}>
                <ChevronLeft size={16} />
            </button>
            <button type="button" aria-label={'Next ' + label} onClick={next}>
                <ChevronRight size={16} />
            </button>
        </div>
    );
}

export function Modal({ title, close, children, wide }) {
    const ref = useRef(null);
    useEffect(() => {
        const dialog = ref.current;
        const trigger = document.activeElement;
        dialog.showModal();
        const previous = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => {
            dialog.close();
            document.body.style.overflow = previous;
            trigger?.focus?.();
        };
    }, []);
    return (
        <dialog
            ref={ref}
            className={'modal' + (wide ? ' wide' : '')}
            onCancel={close}
            aria-labelledby="modal-title"
            onClick={(e) => {
                if (e.target === e.currentTarget) close();
            }}
        >
            <div className="p-6 phone:p-4.5 modal-body">
                <div className="flex items-center gap-2 justify-between row">
                    <h2 id="modal-title">{title}</h2>
                    <button className="icon-button" onClick={close} aria-label="Close dialog">
                        <X size={19} />
                    </button>
                </div>
                {children}
            </div>
        </dialog>
    );
}

export function Empty({ children, action }) {
    return (
        <div className="p-[25px] text-center bg-surface border border-dashed border-line rounded-xl empty">
            <p>{children}</p>
            {action}
        </div>
    );
}
