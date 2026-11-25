#!/usr/bin/env node
/**
 * Fill in the Apple Team ID in the apple-app-site-association (AASA) files so iOS universal links
 * (invite and billing links) open the app.
 *
 *   node backend/scripts/set-aasa-team-id.mjs ABCDE12345     # replace <APPLE_TEAM_ID>
 *   node backend/scripts/set-aasa-team-id.mjs --check         # report files still holding the placeholder
 *
 * Find the Team ID at https://developer.apple.com/account -> Membership details (10 characters).
 * Afterwards deploy the frontend/backend so BOTH live domains serve the updated file, then verify with:
 *   curl -s https://<domain>/.well-known/apple-app-site-association
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PLACEHOLDER = '<APPLE_TEAM_ID>';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const FILES = [
  'backend/public/.well-known/apple-app-site-association',
  'frontend/public/.well-known/apple-app-site-association',
].map((f) => path.join(root, f));

const arg = process.argv[2];

if (!arg) {
  console.error('Usage: set-aasa-team-id.mjs <TEAM_ID> | --check');
  process.exit(2);
}

if (arg === '--check') {
  let pending = 0;
  for (const file of FILES) {
    if (!fs.existsSync(file)) continue;
    const has = fs.readFileSync(file, 'utf8').includes(PLACEHOLDER);
    if (has) pending += 1;
    console.log(`${has ? 'PLACEHOLDER' : 'ok         '}  ${path.relative(root, file)}`);
  }
  process.exit(pending ? 1 : 0);
}

const teamId = arg.trim().toUpperCase();
if (!/^[A-Z0-9]{10}$/.test(teamId)) {
  console.error(`"${arg}" is not a valid Apple Team ID (expected 10 letters/digits, e.g. ABCDE12345).`);
  process.exit(2);
}

for (const file of FILES) {
  if (!fs.existsSync(file)) {
    console.warn(`skip (missing): ${path.relative(root, file)}`);
    continue;
  }
  const next = fs.readFileSync(file, 'utf8').split(PLACEHOLDER).join(teamId);
  JSON.parse(next); // never write a broken AASA file
  fs.writeFileSync(file, next);
  console.log(`updated: ${path.relative(root, file)}`);
}
console.log('\nDeploy so both live domains serve the new file, then re-run with --check and curl the live URLs.');
