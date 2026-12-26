import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useState } from 'react';
import { dateKey } from '../lib/dates';
import { loadWorkspace, readBackup, storageKey } from '../lib/storage';
import { dueReminders, notify, upcomingNotifications } from '../lib/reminders';
import { appColors } from '../lib/app-colors';
import {
    ensureNotificationChannel,
    hideSplashScreen,
    isNativePlatform,
    registerBackButton,
    syncScheduledNotifications,
    syncStatusBar,
} from '../lib/native';

const TrackerContext = createContext(null);

export function TrackerProvider({ children }) {
    const [state, setState] = useState(loadWorkspace);
    const [date, setDate] = useState(dateKey);
    const [message, setMessage] = useState(null);
    const [dialog, setDialog] = useState(() =>
        localStorage.getItem(storageKey) === null ? { type: 'profile', welcome: true } : null,
    );
    const toast = useCallback((text) => setMessage({ text }), []);
    const close = () => setDialog(null);

    const update = useCallback(
        (recipe) => {
            try {
                const current = loadWorkspace();
                const next = readBackup(recipe(current));
                localStorage.setItem(storageKey, JSON.stringify(next));
                setState(next);
                return true;
            } catch {
                toast('Could not save changes. Check your browser storage and try again.');
                return false;
            }
        },
        [toast],
    );

    useLayoutEffect(() => {
        const root = document.documentElement;
        if (state.theme !== 'auto') {
            root.dataset.theme = state.theme;
            return;
        }
        const preference = window.matchMedia('(prefers-color-scheme: dark)');
        const apply = () => {
            root.dataset.theme = preference.matches ? 'dark' : 'light';
        };
        apply();
        preference.addEventListener('change', apply);
        return () => preference.removeEventListener('change', apply);
    }, [state.theme]);

    useLayoutEffect(() => {
        const color = appColors[state.appColor];
        document.documentElement.style.setProperty('--app-color', color);
        document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color);
        syncStatusBar(color, true);
    }, [state.appColor]);

    useEffect(() => {
        ensureNotificationChannel().catch(() => {});
        hideSplashScreen().catch(() => {});
    }, []);

    useEffect(() => {
        let cleanup = () => {};
        registerBackButton(({ canGoBack }) => {
            if (dialog) {
                setDialog(null);
            } else if (canGoBack) {
                window.history.back();
            }
        })
            .then((fn) => {
                cleanup = fn;
            })
            .catch(() => {});
        return () => cleanup();
    }, [dialog]);

    useEffect(() => {
        if (!message) return;
        const timeout = setTimeout(() => setMessage(null), 5000);
        return () => clearTimeout(timeout);
    }, [message]);

    useEffect(() => {
        function sync(event) {
            if (event.key === storageKey || event.key === null) {
                try {
                    setState(loadWorkspace());
                } catch {
                    toast('Unable to read the updated workspace.');
                }
            }
        }
        window.addEventListener('storage', sync);
        return () => window.removeEventListener('storage', sync);
    }, [toast]);

    useEffect(() => {
        if (!isNativePlatform()) return;
        syncScheduledNotifications(
            upcomingNotifications(state),
            state.reminders.channelId || 'medtrack-alarms-v2',
            state.reminders.toneFile || '',
        ).catch(() => {});
    }, [state]);

    useEffect(() => {
        function check() {
            const due = dueReminders(state);
            if (!due.length) return;
            update((current) => ({
                ...current,
                delivered: { ...current.delivered, ...Object.fromEntries(due.map((r) => [r.key, true])) },
            }));
            toast(due.map((r) => r.title + ' · ' + r.body).join(' • '));
            if (!isNativePlatform()) {
                due.forEach((r) => notify(r.title, r.body, r.key).catch(() => {}));
            }
        }
        check();
        const timer = setInterval(check, 15000);
        window.addEventListener('focus', check);
        return () => {
            clearInterval(timer);
            window.removeEventListener('focus', check);
        };
    }, [state, update, toast]);

    function mark(keys, taken) {
        if (date > dateKey()) return toast('You can log doses on or after their scheduled date.');
        const time = new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
        update((current) => {
            const marks = { ...current.doses[date] };
            for (const key of keys) {
                if (taken) marks[key] ||= time;
                else delete marks[key];
            }
            return { ...current, doses: { ...current.doses, [date]: marks } };
        });
    }

    return (
        <TrackerContext.Provider
            value={{ state, update, date, setDate, dialog, open: setDialog, close, toast, mark }}
        >
            {children}
            {message && (
                <div
                    className="fixed bottom-5.5 left-[50%] -translate-x-1/2 z-40 w-max max-w-[calc(100%_-_30px)] rounded-[10px] py-[13px] px-5 text-white bg-primary shadow-[0_4px_20px_#16291c22] text-[13px]"
                    role="status"
                >
                    {message.text}
                </div>
            )}
        </TrackerContext.Provider>
    );
}

export function useTracker() {
    return useContext(TrackerContext);
}
