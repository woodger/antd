// Verifies the official browser builds used for comparison of choice popup events.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import keyboard from '../../reference/ant-design-picker-keyboard-reference.json' with { type: 'json' };
import editor from '../../reference/ant-design-picker-editor-options-reference.json' with { type: 'json' };

const { version, revision, archives, locale, timeZone } = keyboard.reference;
const { dayjs: dayjsPin } = editor.reference;
export const choicePopupReactReference = { version, revision, archives, dayjs: dayjsPin, locale, timeZone };

/** Identifies the archive and executable bytes independently. */
function digest(data) {
  return createHash('sha256').update(data).digest('hex');
}

/** Verifies a package and extracts its published browser entry. */
function readScript({ name, member, sha256, scriptSha256 }) {
  const path = `.upstream/artifacts/${name}`;
  assert.equal(digest(readFileSync(path)), sha256, name);
  const script = execFileSync('tar', ['-xOzf', path, member], { maxBuffer: 16 * 1024 ** 2 });
  assert.equal(digest(script), scriptSha256, member);
  return script.toString();
}

/** Returns the verified source scripts in their browser load order. */
export function loadChoicePopupReactScripts() {
  const [react, reactDOM, antd] = archives.map(readScript);
  const dayjs = readFileSync('node_modules/dayjs/dayjs.min.js', 'utf8');
  assert.equal(digest(dayjs), dayjsPin.sha256);
  return [react, reactDOM, dayjs, antd];
}
