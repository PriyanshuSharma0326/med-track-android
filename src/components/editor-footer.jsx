import { useId, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useTracker } from '../context/tracker-context';

function canDelete(state, collection, id) {
    if (collection === 'medicines') {
        return ![...state.plans, ...state.expenses].some((entry) =>
            entry.items.some((item) => item.medicineId === id),
        );
    }
    if (collection === 'plans') {
        return !Object.values(state.doses).some((marks) =>
            Object.keys(marks).some((key) => key.startsWith(id + '/')),
        );
    }
    return true;
}

export function useDeleteEntry(entity, collection, noun, close) {
    const { state, update, toast } = useTracker();
    const [confirming, setConfirming] = useState(false);
    if (!entity || !canDelete(state, collection, entity.id)) return null;

    function remove() {
        let removed = false;
        if (
            update((s) => {
                if (!canDelete(s, collection, entity.id)) return s;
                removed = true;
                const next = { ...s, [collection]: s[collection].filter((entry) => entry.id !== entity.id) };
                if (collection === 'medicines')
                    next.stockAdjustments = s.stockAdjustments.filter((a) => a.medicineId !== entity.id);
                return next;
            }) &&
            removed
        ) {
            close();
            toast(noun[0].toUpperCase() + noun.slice(1) + ' deleted.');
        }
    }
    return { noun, confirming, setConfirming, remove };
}

export default function EditorFooter({ close, label, deletion }) {
    const promptId = useId();
    return (
        <div className="flex flex-wrap items-center justify-end gap-2 text-right border-t border-t-line pt-4 editor-footer">
            {deletion?.confirming ? (
                <>
                    <span className="text-[12px] font-semibold delete-prompt" id={promptId}>
                        Delete this {deletion.noun}?
                    </span>
                    <div className="flex gap-2 max-w-full" role="group" aria-labelledby={promptId}>
                        <button
                            type="button"
                            autoFocus
                            className="secondary"
                            onClick={() => deletion.setConfirming(false)}
                        >
                            Keep
                        </button>
                        <button type="button" className="text-[#ac4841] secondary" onClick={deletion.remove}>
                            Confirm deletion
                        </button>
                    </div>
                </>
            ) : (
                <>
                    <button type="button" className="secondary" onClick={close}>
                        Cancel
                    </button>
                    {deletion && (
                        <button
                            type="button"
                            className="text-[#ac4841] secondary"
                            aria-label={'Delete ' + deletion.noun}
                            onClick={() => deletion.setConfirming(true)}
                        >
                            <Trash2 size={14} />
                            Delete
                        </button>
                    )}
                    <button type="submit" className="primary">
                        {label}
                    </button>
                </>
            )}
        </div>
    );
}
