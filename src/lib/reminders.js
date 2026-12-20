import { dateKey, offsetDay } from './dates.js';
import { scheduleFor, slots } from './tracker.js';
import { downloadFile } from './storage.js';
import { isNativePlatform, sendNativeNotification } from './native.js';

export function dueReminders(state, now = new Date()) {
    const today = dateKey(now);
    const time = now.toTimeString().slice(0, 5);
    const due = [];
    for (const visit of state.visits) {
        const at = visit.time || '09:00';
        const start = offsetDay(visit.date, -visit.lead);
        const key = ['visit', visit.id, visit.date, at, visit.lead].join('/');
        if (!visit.done && today <= visit.date && (today > start || (today === start && time >= at))) {
            due.push({
                key,
                title: visit.title,
                body: 'Follow-up visit on ' + visit.date + (visit.time ? ' at ' + at : ''),
            });
        }
    }
    if (state.reminders.enabled) {
        const schedule = scheduleFor(state, today);
        for (const slot of slots) {
            if (
                state.reminders[slot] === time &&
                schedule.some((dose) => dose.slot === slot && dose.validDose && !dose.taken)
            ) {
                due.push({
                    key: ['dose', today, slot].join('/'),
                    title: 'Medication reminder',
                    body: 'Check your ' + slot + ' doses.',
                });
            }
        }
    }
    return due.filter((message) => !state.delivered[message.key]);
}

export async function notify(title, body, tag) {
    if (isNativePlatform()) {
        await sendNativeNotification(title, body, tag);
        return;
    }
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    const worker = await navigator.serviceWorker?.getRegistration();
    if (worker?.active)
        await worker.showNotification(title, { body, tag, icon: './medtrack-icon-192-v2.png' });
    else new Notification(title, { body, tag });
}

const escapeText = (value) =>
    value
        .replaceAll('\\', '\\\\')
        .replaceAll('\n', '\\n')
        .replaceAll(',', '\\,')
        .replaceAll(';', '\\;')
        .replaceAll('\r', '');

export function exportVisit(visit) {
    const day = visit.date.replaceAll('-', '');
    const start = visit.time
        ? 'DTSTART:' + day + 'T' + visit.time.replace(':', '') + '00'
        : 'DTSTART;VALUE=DATE:' + day;
    const stamp = new Date()
        .toISOString()
        .replace(/[-:]/g, '')
        .replace(/\.\d{3}/, '');
    const lines = [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//MedTrack//Follow-up//EN',
        'BEGIN:VEVENT',
        'UID:' + visit.id + '@medtrack.local',
        'DTSTAMP:' + stamp,
        start,
        'SUMMARY:' + escapeText(visit.title),
        'DESCRIPTION:' + escapeText(visit.doctor),
        'BEGIN:VALARM',
        'ACTION:DISPLAY',
        'TRIGGER:' + (visit.lead ? '-P' + visit.lead + 'D' : 'PT0M'),
        'DESCRIPTION:Follow-up visit',
        'END:VALARM',
        'END:VEVENT',
        'END:VCALENDAR',
    ];
    downloadFile(
        lines.join('\r\n') + '\r\n',
        'text/calendar;charset=utf-8',
        'medtrack-visit-' + visit.date + '.ics',
    );
}
