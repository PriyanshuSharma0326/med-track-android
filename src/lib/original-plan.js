import { emptyWorkspace } from './workspace.js';

const originalColors = ['sage', 'peach', 'lilac', 'sky', 'rose'];

const catalog = [
    ['pantocid', 'Pantocid DSR', '40 mg', 'Tablet'],
    ['mycofit', 'Mycofit', '500 mg', 'Tablet'],
    ['medrol', 'Medrol', '16 mg', 'Tablet'],
    ['duzela', 'Duzela', '30 mg', 'Capsule'],
    ['palmiges', 'Palmiges', '', 'Capsule'],
    ['calcirol', 'Calcirol', '60,000 IU', 'Sachet'],
    ['shelcal', 'Shelcal', '500 mg', 'Tablet'],
    ['depran', 'Depran', '5 mg', 'Tablet'],
    ['gabapin', 'Gabapin NT', '400 mg', 'Tablet'],
    ['oxcarb', 'Oxcarb', '300 mg', 'Tablet'],
];

function item(id, medicineId, amounts, notes, extra = {}) {
    return { id, medicineId, amounts, notes, weekday: null, start: '', end: '', ...extra };
}

export function originalWorkspace() {
    return {
        ...emptyWorkspace(),
        medicines: catalog.map(([id, name, strength, form], index) => ({
            id,
            name,
            strength,
            form,
            color: originalColors[index % originalColors.length],
        })),
        plans: [
            {
                id: 'original',
                name: 'Neuropathy care plan',
                doctor: 'Dr. Anand Kumar Saxena',
                start: '2026-12-13',
                end: '2027-01-11',
                items: [
                    item('pantocid', 'pantocid', { morning: 1 }, { morning: 'Before breakfast' }),
                    item(
                        'mycofit',
                        'mycofit',
                        { morning: 2, evening: 1 },
                        {
                            morning: 'After breakfast · Swallow whole',
                            evening: 'After dinner · Swallow whole',
                        },
                    ),
                    item(
                        'medrol',
                        'medrol',
                        { morning: 1, evening: 1 },
                        { morning: 'After breakfast', evening: 'After dinner' },
                    ),
                    item('duzela', 'duzela', { morning: 1, evening: 1 }, {}),
                    item('palmiges', 'palmiges', { morning: 1, evening: 1 }, {}),
                    item(
                        'calcirol',
                        'calcirol',
                        { morning: 1 },
                        { morning: 'With ½ glass water after a meal' },
                        { weekday: 0 },
                    ),
                    item(
                        'medrol-taper',
                        'medrol',
                        { afternoon: 0.5 },
                        { afternoon: 'After lunch · Phase 1 taper' },
                        { end: '2026-12-22' },
                    ),
                    item(
                        'shelcal',
                        'shelcal',
                        { afternoon: 1 },
                        { afternoon: 'After lunch · Spaced from morning meds & Pantocid DSR' },
                    ),
                    item(
                        'depran',
                        'depran',
                        { evening: 1 },
                        { evening: 'After dinner · May cause drowsiness' },
                    ),
                    item('gabapin', 'gabapin', { evening: 1 }, { evening: 'At bedtime' }),
                    item('oxcarb', 'oxcarb', { evening: 1 }, { evening: 'At bedtime' }),
                ],
            },
        ],
        visits: [
            {
                id: 'original-visit',
                title: 'Neurology follow-up',
                doctor: 'Dr. Anand Kumar Saxena · NCV',
                date: '2027-01-12',
                time: '',
                lead: 1,
                done: false,
            },
        ],
    };
}

export const legacyKeys = {
    pantocid: 'pantocid/morning',
    mycofit_am: 'mycofit/morning',
    medrol_am: 'medrol/morning',
    duzela_am: 'duzela/morning',
    palmiges_am: 'palmiges/morning',
    calcirol: 'calcirol/morning',
    medrol_pm: 'medrol-taper/afternoon',
    shelcal: 'shelcal/afternoon',
    mycofit_nt: 'mycofit/evening',
    medrol_nt: 'medrol/evening',
    duzela_nt: 'duzela/evening',
    palmiges_nt: 'palmiges/evening',
    depran: 'depran/evening',
    gabapin: 'gabapin/evening',
    oxcarb: 'oxcarb/evening',
};
