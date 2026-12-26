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

function readCapture(directory, path) {
  if (!present(path)) return undefined;
  const absolutePath = resolve(directory, path);
  try {
    const info = statSync(absolutePath);
    if (!info.isFile() || info.size === 0) return undefined;
    const content = readFileSync(absolutePath);
    return content.length > 0 ? content : undefined;
  } catch {
    return undefined;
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
  const desktop = readCapture(directory, record.captures?.desktop);
  const mobile = readCapture(directory, record.captures?.mobile);
  if (!desktop || !mobile) {
    errors.push('Sunt necesare fișierele capturilor desktop și mobil.');
  } else if (desktop.equals(mobile)) {
    errors.push('Capturile desktop și mobil trebuie să fie distincte.');
  }
  return errors;
}

try {
  const [file] = process.argv.slice(2);
  if (!file) throw new Error('Utilizare: node docs/adventure-hub/check-editorial-preview.mjs <fișa.json>');
  const record = JSON.parse(readFileSync(file, 'utf8'));
  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    throw new Error('Fișa de predare trebuie să fie un obiect JSON.');
  }
  const errors = check(record, dirname(resolve(file)));
  if (errors.length) {
    for (const error of errors) console.error(error);
    process.exitCode = 1;
  } else {
    console.log(`Fișă completă pentru versiunea ${record.revision}. Verifică dovezile înainte de aprobarea proprietarului.`);
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
