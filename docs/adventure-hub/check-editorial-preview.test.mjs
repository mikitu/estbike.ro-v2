import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const checker = fileURLToPath(new URL('./check-editorial-preview.mjs', import.meta.url));
const requiredChecks = [
  'template', 'concept', 'instructions', 'composition', 'hero', 'photography',
  'relationships', 'claims', 'romanian', 'voice', 'render', 'screenshots',
  'corrections', 'acceptance',
];

test('fișa de predare cere toate dovezile și două capturi distincte', async (t) => {
  const directory = mkdtempSync(join(tmpdir(), 'editorial-preview-test-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const fixture = join(directory, 'preview.json');
  const desktop = join(directory, 'desktop.png');
  writeFileSync(desktop, 'conținut de probă desktop');
  writeFileSync(join(directory, 'mobile.png'), 'conținut de probă mobil');
  writeFileSync(join(directory, 'empty.png'), '');
  symlinkSync('desktop.png', join(directory, 'alias.png'));
  copyFileSync(desktop, join(directory, 'copy.png'));

  const valid = {
    revision: 'regression/render-1',
    checks: Object.fromEntries(requiredChecks.map(key => [key, { status: 'pass', evidence: 'dovadă de probă' }])),
    captures: { desktop: 'desktop.png', mobile: 'mobile.png' },
  };

  const verify = (record) => {
    writeFileSync(fixture, JSON.stringify(record));
    const result = spawnSync(process.execPath, [checker, fixture], { encoding: 'utf8' });
    assert.ifError(result.error);
    return result;
  };

  const accepted = verify(valid);
  assert.equal(accepted.status, 0);
  assert.match(accepted.stdout, /regression\/render-1/);

  const blocked = [
    ['revizie absentă', record => delete record.revision, /versiunii randate/],
    ['dovadă goală', record => { record.checks.romanian.evidence = ' '; }, /romanian/],
    ['compoziție respinsă', record => { record.checks.composition.status = 'blocked'; }, /composition/],
    ['relație neeligibilă', record => { record.checks.relationships.status = 'blocked'; }, /relationships/],
    ['date neverificate', record => { record.checks.claims.status = 'blocked'; }, /claims/],
    ['captură din altă revizie', record => { record.checks.screenshots.status = 'blocked'; }, /screenshots/],
    ...requiredChecks.map(key => [`control absent: ${key}`, record => delete record.checks[key], new RegExp(key)]),
    ...['missing.png', 'empty.png', '.'].map(path => [
      `fișier invalid: ${path}`, record => { record.captures.mobile = path; }, /fișierele capturilor/,
    ]),
    ...['desktop.png', 'alias.png', 'copy.png'].map(path => [
      `captură duplicată: ${path}`, record => { record.captures.mobile = path; }, /distincte/,
    ]),
  ];

  for (const [name, change, message] of blocked) {
    await t.test(name, () => {
      const record = structuredClone(valid);
      change(record);
      const result = verify(record);
      assert.equal(result.status, 1);
      assert.match(result.stderr, message);
    });
  }
});
