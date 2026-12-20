// The names are also the values stored in profiles and backups.
export const avatars = {
    Person: ['🙂', 'gold'],
    Leaf: ['🌿', 'sage'],
    Flower: ['🌸', 'rose'],
    Mountain: ['🏔️', 'sky'],
    Cat: ['🐱', 'gold'],
    Bird: ['🐦', 'sky'],
    Fox: ['🦊', 'peach'],
    Panda: ['🐼', 'sage'],
    Otter: ['🦦', 'sky'],
    Koala: ['🐨', 'lilac'],
    Turtle: ['🐢', 'sage'],
    Owl: ['🦉', 'peach'],
    Penguin: ['🐧', 'sky'],
    Butterfly: ['🦋', 'lilac'],
    Sunflower: ['🌻', 'gold'],
    Cactus: ['🌵', 'sage'],
    Rainbow: ['🌈', 'rose'],
    Planet: ['🪐', 'lilac'],
};

function rawBmi(heightCm, weightKg) {
    if (!(heightCm > 0 && weightKg > 0)) return null;
    const bmi = weightKg / (heightCm / 100) ** 2;
    return Number.isFinite(bmi) && bmi > 0 ? bmi : null;
}

export function calculateBmi(heightCm, weightKg) {
    return rawBmi(heightCm, weightKg)?.toFixed(1) ?? null;
}

// CDC adult categories apply from age 20. Compare before rounding for display.
export function bmiSummary({ age, heightCm, weightKg }) {
    const bmi = rawBmi(heightCm, weightKg);
    if (bmi === null || (age !== null && age < 2)) return null;
    const value = bmi.toFixed(1);
    if (age === null || age < 20) {
        return {
            value,
            detail:
                age === null
                    ? 'Add your age in Settings to see the applicable range.'
                    : 'For ages 2–19, BMI ranges depend on age and sex-specific growth charts.',
        };
    }
    const ranges = [
        [18.5, 'Underweight range', 'Below 18.5'],
        [25, 'Healthy weight range', '18.5 to under 25'],
        [30, 'Overweight range', '25 to under 30'],
        [Infinity, 'Obesity range', '30 and above'],
    ];
    const [upper, label, detail] = ranges.find(([limit]) => bmi < limit);
    return {
        value: Number(value) === upper ? '< ' + upper : value,
        label,
        detail: detail + ' kg/m²',
        encouragement: bmi < 18.5 || bmi >= 25,
    };
}

export function validProfile(profile) {
    const positiveMeasurement = (value) => value === null || (Number.isFinite(value) && value > 0);
    return (
        typeof profile?.name === 'string' &&
        profile.name.trim().length > 0 &&
        Object.hasOwn(avatars, profile.icon) &&
        (profile.age === null || (Number.isSafeInteger(profile.age) && profile.age >= 0)) &&
        positiveMeasurement(profile.heightCm) &&
        positiveMeasurement(profile.weightKg)
    );
}
