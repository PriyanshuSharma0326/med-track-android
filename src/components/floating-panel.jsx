import { useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

export default function FloatingPanel({ anchor, width, maxHeight = 320, onDismiss, children, ...props }) {
    const panel = useRef(null);
    useLayoutEffect(() => {
        const element = panel.current;
        const trigger = anchor.current;
        if (!trigger) return;
        element.showPopover?.();

        function position() {
            const box = trigger.getBoundingClientRect();
            const viewport = window.visualViewport;
            const edge = 8;
            const left = (viewport?.offsetLeft || 0) + edge;
            const top = (viewport?.offsetTop || 0) + edge;
            const right = left + (viewport?.width || document.documentElement.clientWidth) - edge * 2;
            const bottom = top + (viewport?.height || window.innerHeight) - edge * 2;
            const panelWidth = Math.min(width || box.width, right - left);
            const below = bottom - box.bottom - 4;
            const above = box.top - top - 4;
            element.style.width = panelWidth + 'px';
            const desired = Math.min(element.scrollHeight + 2, maxHeight);
            const flip = below < desired && above > below;
            element.style.maxHeight = Math.max(0, Math.min(maxHeight, flip ? above : below)) + 'px';
            element.style.left = Math.max(left, Math.min(box.left, right - panelWidth)) + 'px';
            element.style.top = (flip ? box.top - element.offsetHeight - 4 : box.bottom + 4) + 'px';
        }
        position();
        const observer = new ResizeObserver(position);
        observer.observe(trigger);
        observer.observe(element);
        document.addEventListener('scroll', position, true);
        window.addEventListener('resize', position);
        window.visualViewport?.addEventListener('resize', position);
        window.visualViewport?.addEventListener('scroll', position);
        return () => {
            observer.disconnect();
            document.removeEventListener('scroll', position, true);
            window.removeEventListener('resize', position);
            window.visualViewport?.removeEventListener('resize', position);
            window.visualViewport?.removeEventListener('scroll', position);
            element.hidePopover?.();
        };
    }, [anchor, width, maxHeight]);

    useLayoutEffect(() => {
        function outside(event) {
            if (!anchor.current?.contains(event.target) && !panel.current?.contains(event.target))
                onDismiss(false);
        }
        function escape(event) {
            if (event.key === 'Escape') {
                event.preventDefault();
                event.stopPropagation();
                onDismiss(true);
            }
        }
        document.addEventListener('pointerdown', outside, true);
        document.addEventListener('focusin', outside, true);
        document.addEventListener('keydown', escape, true);
        return () => {
            document.removeEventListener('pointerdown', outside, true);
            document.removeEventListener('focusin', outside, true);
            document.removeEventListener('keydown', escape, true);
        };
    }, [anchor, onDismiss]);

    return createPortal(
        <div {...props} ref={panel} popover="manual" data-floating-panel="">
            {children}
        </div>,
        anchor.current?.closest('dialog') || document.body,
    );
}
