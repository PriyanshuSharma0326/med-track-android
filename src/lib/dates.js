export function dateKey(date = new Date()) {
    return [
        String(date.getFullYear()).padStart(4, '0'),
        String(date.getMonth() + 1).padStart(2, '0'),
        String(date.getDate()).padStart(2, '0'),
    ].join('-');
}

export function localDate(key) {
    return new Date(key + 'T12:00:00');
}

export function validDate(key) {
    return (
        typeof key === 'string' &&
        /^\d{4}-\d{2}-\d{2}$/.test(key) &&
        key >= '0001-01-01' &&
        dateKey(localDate(key)) === key
    );
}

export function offsetDay(key, offset) {
    const date = localDate(key);
    date.setDate(date.getDate() + offset);
    return dateKey(date);
}

export function daysBetween(start, end) {
    return Math.round((localDate(end) - localDate(start)) / 86400000);
}

export function formatDate(key, options = { day: 'numeric', month: 'short', year: 'numeric' }) {
    return localDate(key).toLocaleDateString('en-US', options);
}

export function formatTime(time) {
    const [hour, minute] = time.split(':').map(Number);
    return (hour % 12 || 12) + ':' + String(minute).padStart(2, '0') + (hour < 12 ? ' AM' : ' PM');
}
