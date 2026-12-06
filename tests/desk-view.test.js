import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';

test('room inventory cards inherit the active theme for their room numbers', () => {
    const source = readFileSync(new URL('../src/components/DeskView.jsx', import.meta.url), 'utf8');
    assert.doesNotMatch(source, /\btheme-dark-scope\b/, 'A dark foreground on a light card hides the room number');
});
