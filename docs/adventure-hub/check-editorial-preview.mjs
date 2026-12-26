import { readFileSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const requirements = [
  'template', 'concept', 'instructions', 'composition', 'hero', 'photography',
  'relationships', 'claims', 'romanian', 'voice', 'render', 'screenshots',
  'corrections', 'acceptance',
];

function present(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function nonemptyFile(path) {
  try {
    const info = statSync(path);
    return info.isFile() && info.size > 0;
  } catch {
    return false;
  }
}

function check(record, directory) {
  const errors = [];
  if (!present(record.revision)) errors.push('Lipsește identificatorul versiunii randate.');
  for (const key of requirements) {
    const result = record.checks?.[key];
    if (result?.status !== 'pass' || !present(result.evidence)) {
      errors.push(`${key}: ${present(result?.evidence) ? result.evidence : 'lipsește dovada unui control trecut'}`);
    }
  }
  const captures = ['desktop', 'mobile'].map(view => record.captures?.[view]);
  if (captures.some(path => !present(path) || !nonemptyFile(resolve(directory, path)))) {
    errors.push('Sunt necesare fișierele capturilor desktop și mobil.');
  } else if (resolve(directory, captures[0]) === resolve(directory, captures[1])) {
    errors.push('Capturile desktop și mobil trebuie să fie distincte.');
  }
  return errors;
}

try {
  const [file] = process.argv.slice(2);
  if (!file) throw new Error('Utilizare: node docs/adventure-hub/check-editorial-preview.mjs <fișa.json>');
  const record = JSON.parse(readFileSync(file, 'utf8'));
  const errors = check(record, dirname(resolve(file)));
  if (errors.length) {
    for (const error of errors) console.error(error);
    process.exitCode = 1;
  } else {
    console.log(`Fișă completă pentru versiunea ${record.revision}. Urmează aprobarea proprietarului.`);
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
