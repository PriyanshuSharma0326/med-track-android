import test from 'node:test';
import assert from 'node:assert/strict';
import { avatars, bmiSummary } from '../src/lib/profile.js';
import { emptyWorkspace } from '../src/lib/workspace.js';
import { readBackup } from '../src/lib/storage.js';

const profile = { name: 'Alex', age: 20, heightCm: 100, weightKg: 25, icon: 'Fox' };

test('adult BMI ranges use the full measurement at each cutoff', () => {
    for (const [weightKg, label] of [
        [18.49, 'Underweight range'],
        [18.5, 'Healthy weight range'],
        [24.99, 'Healthy weight range'],
        [25, 'Overweight range'],
        [29.99, 'Overweight range'],
        [30, 'Obesity range'],
    ]) {
        const result = bmiSummary({ ...profile, weightKg });
        assert.equal(result.label, label);
        assert.equal(result.encouragement, label !== 'Healthy weight range');
    }
    assert.equal(bmiSummary({ ...profile, weightKg: 24.99 }).value, '< 25');
});

test('missing measurements and younger profiles never receive an adult range', () => {
    assert.equal(bmiSummary({ ...profile, weightKg: null }), null);
    assert.equal(bmiSummary({ ...profile, age: 1 }), null);
    for (const age of [null, 2, 19]) assert.equal(bmiSummary({ ...profile, age }).label, undefined);
});

test('onboarding state and all profile icons survive a backup round trip', () => {
    for (const icon of Object.keys(avatars)) {
        const state = { ...emptyWorkspace(), profile: { ...profile, icon }, introduction: 'bmi' };
        assert.deepEqual(readBackup(JSON.parse(JSON.stringify(state))), state);
    }
    assert.throws(() => readBackup({ ...emptyWorkspace(), introduction: 'bmi' }));
});
