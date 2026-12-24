import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { ms } from '../src/i18n/ms';
import { createLookup, fill } from '../src/i18n/translate';
import { displayDate } from '../src/services/displayDate';
import { malayNames, plantName } from '../src/services/plantNames';

const src = join(import.meta.dirname, '../src');
const files = readdirSync(src, { recursive: true, encoding: 'utf8' }).filter(name => /\.tsx?$/.test(name) && !name.startsWith('i18n'));
const slots = (text: string) => [...text.matchAll(/\{\w+\}/g)].map(match => match[0]).sort();

test('every translated string on the screens has Malay text', () => {
  const missing: string[] = [];
  for (const file of files) for (const [, , raw] of readFileSync(join(src, file), 'utf8').matchAll(/\bt\(\s*(['"])((?:\\.|(?!\1).)*)\1/g)) {
    const text = raw.replace(/\\(['"\\])/g, '$1');
    if (!Object.hasOwn(ms, text)) missing.push(`${file}: ${text}`);
  }
  assert.deepEqual(missing, []);
});

test('Malay text keeps the same placeholders and is never empty', () => {
  for (const [english, malay] of Object.entries(ms)) {
    assert.ok(malay.trim(), english);
    assert.deepEqual(slots(malay), slots(english), english);
  }
});

test('lookup fills values, matches finished sentences and leaves unknown text alone', () => {
  const lookup = createLookup({ 'Inspect block {id}': 'Periksa blok {id}', 'The job status is {name}': 'Status tugasan ialah {name}', 'Open': 'Buka', 'Due {date}': 'Tarikh akhir {date}' });
  assert.equal(lookup('Inspect block {id}', { id: 4 }), 'Periksa blok 4');
  assert.equal(lookup('Inspect block 4'), 'Periksa blok 4');
  assert.equal(lookup('The job status is Open'), 'Status tugasan ialah Buka');
  assert.equal(lookup('A note from staff'), 'A note from staff');
  assert.equal(lookup('Due to rain we stopped'), 'Due to rain we stopped');
  assert.equal(lookup('constructor'), 'constructor');
  assert.equal(fill('Block {id}', { id: 4 }), 'Block 4');
});

test('dates and plant names follow the language', () => {
  assert.equal(displayDate('2026-12-23', 'ms'), '23 Dis 2026');
  assert.equal(displayDate('2026-12-23'), '23 Dec 2026');
  const plant = { common_name: 'Touch-me-not', predicted_species: 'Mimosa pudica' };
  assert.equal(plantName(plant, 'en'), 'Touch-me-not');
  assert.equal(plantName(plant, 'ms'), 'Semalu');
  const catalog = JSON.parse(readFileSync(join(src, '../../backend/species_catalog.json'), 'utf8'));
  assert.deepEqual(Object.keys(malayNames).sort(), Object.keys(catalog).sort());
});

test('the invasive explanation makes no claim about safety for people', () => {
  const english = 'Invasive means a plant that spreads and harms native plants. It does not tell you whether the plant is dangerous to people.';
  assert.match(ms[english], /tidak menunjukkan sama ada tumbuhan itu berbahaya kepada manusia/);
});
