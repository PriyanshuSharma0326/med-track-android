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
                    key: ['dose', today, slot, state.reminders[slot]].join('/'),
                    title: 'Medication reminder',
                    body: 'Check your ' + slot + ' doses.',
                });
            }
        }
    }
    return due.filter((message) => !state.delivered[message.key]);
}

function stableNotificationId(key, base) {
    let hash = 0;
    for (let i = 0; i < key.length; i += 1) {
        hash = (hash * 31 + key.charCodeAt(i)) % 90000000;
    }
    return base + hash;
}

function scheduledAt(day, time) {
    const [year, month, date] = day.split('-').map(Number);
    const [hour, minute] = time.split(':').map(Number);
    return new Date(year, month - 1, date, hour, minute, 0, 0);
}

export function upcomingNotifications(state, now = new Date(), days = 14) {
    const today = dateKey(now);
    const nowMs = now.getTime();
    const planned = [];

    if (state.reminders.enabled) {
        for (let i = 0; i < days; i += 1) {
            const day = offsetDay(today, i);
            const schedule = scheduleFor(state, day);
            for (const slot of slots) {
                const doses = schedule.filter((dose) => dose.slot === slot && dose.validDose && !dose.taken);
                if (!doses.length) continue;
                const time = state.reminders[slot];
                const at = scheduledAt(day, time);
                if (at.getTime() <= nowMs) continue;
                const key = ['dose', day, slot, time].join('/');
                if (state.delivered[key]) continue;
                const names = doses.map((dose) => dose.medicine.name);
                const summary =
                    names.length <= 2
                        ? names.join(', ')
                        : names.slice(0, 2).join(', ') + ` +${names.length - 2} more`;
                planned.push({
                    id: stableNotificationId(key, 100000),
                    key,
                    title: `${slot[0].toUpperCase() + slot.slice(1)} dose reminder`,
                    body: `Time to take: ${summary}`,
                    at,
                });
            }
        }
    }

    for (const visit of state.visits) {
        if (visit.done) continue;
        const time = visit.time || '09:00';
        const alertDay = offsetDay(visit.date, -visit.lead);
        const at = scheduledAt(alertDay, time);
        if (at.getTime() <= nowMs) continue;
        const key = ['visit', visit.id, visit.date, time, visit.lead].join('/');
        if (state.delivered[key]) continue;
        planned.push({
            id: stableNotificationId(key, 200000),
            key,
            title: visit.title,
            body: 'Follow-up visit on ' + visit.date + (visit.time ? ' at ' + time : ''),
            at,
        });
    }

    return planned.sort((a, b) => a.at.getTime() - b.at.getTime());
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
