import { defaultAppColor } from './app-colors.js';

export function emptyWorkspace() {
    return {
        version: 2,
        medicines: [],
        plans: [],
        visits: [],
        expenses: [],
        stockAdjustments: [],
        doses: {},
        logs: {},
        customEffects: [],
        theme: 'auto',
        appColor: defaultAppColor,
        profile: null,
        reminders: { enabled: false, morning: '08:30', afternoon: '14:00', evening: '21:30' },
        delivered: {},
    };
}
