import { validDate } from './dates.js';
import { forms, colors, slots } from './tracker.js';
import { originalWorkspace, legacyKeys } from './original-plan.js';
import { emptyWorkspace } from './workspace.js';
import { validExpense } from './expenses.js';
import { validProfile } from './profile.js';
import { appColors, defaultAppColor } from './app-colors.js';
import { isNativePlatform, saveAndShareBlob } from './native.js';

export const storageKey = 'medtrack.workspace.v1';
const record = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const string = (value) => typeof value === 'string';
const validTime = (value) => string(value) && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
const range = (start, end) => validDate(start) && validDate(end) && start <= end;
const unique = (list) =>
    Array.isArray(list) &&
    list.every((row) => record(row) && string(row.id) && row.id && !row.id.includes('/')) &&
    new Set(list.map((row) => row.id)).size === list.length;

function validateHistory(history, check) {
    return (
        record(history) &&
        Object.entries(history).every(([date, entry]) => validDate(date) && record(entry) && check(entry))
    );
}

function validLog(log) {
    return (
        ['pain', 'balance', 'energy'].every(
            (field) => Number.isInteger(log[field]) && log[field] >= 0 && log[field] <= 5,
        ) &&
        Array.isArray(log.effects) &&
        log.effects.every(string) &&
        string(log.note)
    );
}

function migrateLegacy(raw) {
    const state = originalWorkspace();
    for (const [date, marks] of Object.entries(raw.doses)) {
        state.doses[date] = {};
        for (const [id, time] of Object.entries(marks)) {
            if (Object.hasOwn(legacyKeys, id) && time) state.doses[date]['original/' + legacyKeys[id]] = time;
        }
    }
    state.logs = raw.logs;
    state.theme = raw.theme || 'light';
    if (raw.reminders) {
        const { night, ...other } = raw.reminders;
        Object.assign(state.reminders, other, { evening: night || state.reminders.evening });
    }
    return state;
}

export function readBackup(raw) {
    let state = raw;
    if (record(raw) && !Object.hasOwn(raw, 'version') && record(raw.doses) && record(raw.logs))
        state = migrateLegacy(raw);
    if (state?.version === 1) state = { ...state, version: 2, expenses: [] };
    function fail() {
        throw new Error('This file is not a valid MedTrack backup.');
    }
    if (
        !record(state) ||
        state.version !== 2 ||
        !unique(state.medicines) ||
        !unique(state.plans) ||
        !unique(state.visits)
    )
        fail();
    const ids = new Set(state.medicines.map((m) => m.id));
    if (!Object.hasOwn(state, 'stockAdjustments')) state = { ...state, stockAdjustments: [] };
    if (!Array.isArray(state.stockAdjustments)) fail();
    const adjusted = new Set();
    for (const entry of state.stockAdjustments) {
        if (
            !record(entry) ||
            !validDate(entry.date) ||
            !ids.has(entry.medicineId) ||
            !Number.isFinite(entry.opening)
        )
            fail();
        const key = entry.date + '/' + entry.medicineId;
        if (adjusted.has(key)) fail();
        adjusted.add(key);
    }
    if (!unique(state.expenses) || !state.expenses.every((expense) => validExpense(expense, ids))) fail();
    if (
        !state.medicines.every(
            (m) =>
                string(m.name) &&
                m.name.trim() &&
                string(m.strength) &&
                forms.includes(m.form) &&
                colors.includes(m.color),
        )
    )
        fail();
    for (const plan of state.plans) {
        if (
            !string(plan.name) ||
            !plan.name.trim() ||
            !string(plan.doctor) ||
            !range(plan.start, plan.end) ||
            !unique(plan.items) ||
            !plan.items.length
        )
            fail();
        for (const item of plan.items) {
            if (
                !ids.has(item.medicineId) ||
                !record(item.amounts) ||
                !record(item.notes) ||
                !Object.values(item.notes).every(string)
            )
                fail();
            if (
                !slots.some((slot) => item.amounts[slot] > 0) ||
                !Object.entries(item.amounts).every(
                    ([slot, n]) => slots.includes(slot) && Number.isFinite(n) && n >= 0,
                )
            )
                fail();
            if (
                item.weekday !== null &&
                !(Number.isInteger(item.weekday) && item.weekday >= 0 && item.weekday <= 6)
            )
                fail();
            if (
                !range(item.start || plan.start, item.end || plan.end) ||
                (item.start && item.start < plan.start) ||
                (item.end && item.end > plan.end)
            )
                fail();
        }
    }
    if (
        !state.visits.every(
            (v) =>
                string(v.title) &&
                v.title.trim() &&
                string(v.doctor) &&
                validDate(v.date) &&
                (v.time === '' || validTime(v.time)) &&
                [0, 1, 2, 7].includes(v.lead) &&
                typeof v.done === 'boolean',
        )
    )
        fail();
    if (
        !validateHistory(state.doses, (marks) => Object.values(marks).every(string)) ||
        !validateHistory(state.logs, validLog)
    )
        fail();
    if (
        !['auto', 'dark', 'light'].includes(state.theme) ||
        !record(state.reminders) ||
        typeof state.reminders.enabled !== 'boolean' ||
        !slots.every((slot) => validTime(state.reminders[slot])) ||
        (state.reminders.toneLabel != null && !string(state.reminders.toneLabel)) ||
        (state.reminders.channelId != null && !string(state.reminders.channelId)) ||
        (state.reminders.toneFile != null && !string(state.reminders.toneFile))
    )
        fail();
    if (!record(state.delivered) || !Object.values(state.delivered).every((v) => v === true)) fail();
    if (state.profile != null && !validProfile(state.profile)) fail();
    if (state.introduction != null && !['bmi', 'tour'].includes(state.introduction)) fail();
    if (state.introduction === 'bmi' && !state.profile) fail();
    state = { profile: null, customEffects: [], appColor: defaultAppColor, ...state };
    if (typeof state.appColor !== 'string' || !Object.hasOwn(appColors, state.appColor)) fail();
    if (
        !Array.isArray(state.customEffects) ||
        !state.customEffects.every((effect) => string(effect) && effect.trim())
    )
        fail();
    return state;
}

export function upgradeLocalWorkspace(raw) {
    const state = readBackup(raw);
    if (raw.version !== 1) return state;
    const original = originalWorkspace();
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    const recorded = Object.values(state.doses).some((marks) =>
        Object.keys(marks).some((key) => key.startsWith('original/')),
    );
    const plans = state.plans.filter((plan) => recorded || !same(plan, original.plans[0]));
    const referenced = new Set(plans.flatMap((plan) => plan.items.map((item) => item.medicineId)));
    const medicines = state.medicines.filter(
        (m) => referenced.has(m.id) || !original.medicines.some((sample) => same(m, sample)),
    );
    const visits = state.visits.filter((visit) => !same(visit, original.visits[0]));
    return { ...state, plans, medicines, visits };
}

export function loadWorkspace() {
    const data = localStorage.getItem(storageKey);
    return data === null ? emptyWorkspace() : upgradeLocalWorkspace(JSON.parse(data));
}

export function downloadFile(text, type, filename) {
    const blob = new Blob([text], { type });
    if (isNativePlatform()) {
        saveAndShareBlob(blob, filename).catch(() => {});
        return;
    }
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}
