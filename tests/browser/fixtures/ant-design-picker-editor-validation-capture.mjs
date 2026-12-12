// Captures editor validation across focus and value changes in the pinned React bundle.
import { strict as assert } from 'node:assert';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import focusReference from '../../reference/ant-design-picker-focus-reference.json'
  with { type: 'json' };
import editorReference from '../../reference/ant-design-picker-editor-options-reference.json'
  with { type: 'json' };

const pinned = focusReference.reference;
const dayjsPin = editorReference.reference.dayjs;

/** Verifies the archive and the unmodified script member before evaluating it. */
function readBundle({ name, member, sha256, scriptSha256 }) {
  const archive = `.upstream/artifacts/${name}`;
  assert.equal(hash(readFileSync(archive)), sha256, archive);
  const script = execFileSync('tar', ['-xOzf', archive, member], { maxBuffer: 16 * 1024 ** 2 });
  assert.equal(hash(script), scriptSha256, member);
  return script.toString();
}

/** Computes the checksum for each input to the reference capture. */
function hash(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

/** Mounts a controlled picker and records proposals separately from displayed text. */
async function mount(page, scripts, profile) {
  await page.goto('about:blank');
  await page.setContent('<div id="root"></div>');
  for (const content of scripts) await page.addScriptTag({ content });
  const version = await page.evaluate(({ preserve, kind }) => {
    const { antd, dayjs, React, ReactDOM } = window;
    const { createElement: h, useState } = React;
    let changes = 0;
    let drafts = 0;
    const clock = kind !== 'calendar';
    const scalar = kind === 'clock';
    let Picker = antd.DatePicker.RangePicker;
    if (clock) Picker = scalar ? antd.TimePicker : antd.TimePicker.RangePicker;
    const id = scalar ? 'start' : { start: 'start', end: 'end' };
    const initial = clock
      ? [dayjs('2026-10-10T10:23:44'), dayjs('2026-10-20T17:45:56')]
      : [dayjs('2026-10-10'), dayjs('2026-10-20')];
    const replacement = clock
      ? [dayjs('2028-02-29T18:45:56'), dayjs('2028-03-05T19:20:30')]
      : [dayjs('2028-02-29'), dayjs('2028-03-05')];

    /** The owner's controls update the picker without submitting an editor. */
    function Fixture() {
      const [value, setValue] = useState(scalar ? initial[0] : initial);
      const [short, setShort] = useState(false);
      const replace = () => setValue(scalar ? replacement[0] : replacement);
      const replaceStart = () => setValue([replacement[0], value[1]]);
      return h(antd.ConfigProvider, { theme: { token: { motion: false } } },
        h('div', null,
          h(Picker, {
            id, value, preserveInvalidOnBlur: preserve, format: short ? 'HH:mm' : undefined,
            onChange: next => {
              changes++;
              setValue(next);
            },
            onCalendarChange: () => { drafts++; }
          }),
          h('button', { id: 'outside' }, 'Outside'),
          h('button', { id: 'replace', onClick: replace }, 'Replace'),
          clock && h('button', { id: 'reformat', onClick: () => setShort(true) }, 'Short format'),
          clock && !scalar && h('button', { id: 'replace-start', onClick: replaceStart }, 'Replace start'),
          clock && !scalar && h('button', { id: 'clone', onClick: () => setValue([...value]) }, 'Clone')));
    }

    // Read the live callback counts at the same point as the DOM.
    window.readRangeEvents = () => ({ changes, drafts });
    const root = ReactDOM.createRoot(document.getElementById('root'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, profile);
  assert.equal(version, pinned.version);
}

/** Reads values and ARIA after both React's layout work and deferred field resets settle. */
function readEditorFrame(page) {
  return page.evaluate(async () => {
    for (let frame = 0; frame < 4; frame++) {
      await new Promise(resolve => requestAnimationFrame(resolve));
    }

    const editors = Array.from(document.querySelectorAll('#start, #end'));
    return {
      texts: editors.map(editor => editor.value),
      invalid: editors.map(editor => editor.getAttribute('aria-invalid')),
      focus: document.activeElement.id,
      open: Boolean(document.querySelector('.ant-picker-dropdown:not(.ant-picker-dropdown-hidden)')),
      ...window.readRangeEvents()
    };
  });
}

/** Records both endpoints through Escape, reopen, blur, and value replacement. */
async function captureDateRanges(page, scripts) {
  const samples = [];
  for (const endpoint of ['start', 'end']) {
    const editor = page.locator(`#${endpoint}`);
    const other = page.locator(endpoint === 'start' ? '#end' : '#start');
    for (const preserve of [true, false]) {
      await mount(page, scripts, { preserve, kind: 'calendar' });
      await editor.fill('2025-02-29');
      const frames = { input: await readEditorFrame(page) };

      if (preserve) {
        await editor.press('Escape');
        frames.escape = await readEditorFrame(page);
        await editor.click();
        frames.reopen = await readEditorFrame(page);
        await page.locator('#outside').click();
        frames.blur = await readEditorFrame(page);
        await page.locator('#replace').click();
        frames.replace = await readEditorFrame(page);
      }
      else {
        await other.click();
        frames.switch = await readEditorFrame(page);
      }
      samples.push({ endpoint, preserve, frames });
    }
  }
  return samples;
}

/** Observes whether a clock's formatted replacement and parse error stay synchronized. */
async function captureClocks(page, scripts) {
  const profiles = [
    { kind: 'clock-range', endpoint: 'start', action: 'replace' },
    { kind: 'clock-range', endpoint: 'end', action: 'replace' },
    { kind: 'clock-range', endpoint: 'end', action: 'replace-start' },
    { kind: 'clock-range', endpoint: 'start', action: 'clone' },
    { kind: 'clock-range', endpoint: 'start', action: 'reformat' },
    { kind: 'clock-range', endpoint: 'end', action: 'reformat' },
    { kind: 'clock-range', endpoint: 'start', action: 'hover' },
    { kind: 'clock-range', endpoint: 'end', action: 'choose' },
    { kind: 'clock', endpoint: 'start', action: 'replace' },
    { kind: 'clock', endpoint: 'start', action: 'reformat' },
    { kind: 'clock', endpoint: 'start', action: 'hover' }
  ];
  const samples = [];
  for (const profile of profiles) {
    await mount(page, scripts, { ...profile, preserve: true });
    const editor = page.locator(`#${profile.endpoint}`);
    await editor.fill('25:00:00');
    const frames = { input: await readEditorFrame(page) };

    if (profile.action === 'hover' || profile.action === 'choose') {
      const cell = page.locator('[data-type="hour"] li[data-value="13"]:visible');
      await cell.hover();
      frames.preview = await readEditorFrame(page);
      if (profile.action === 'choose') await cell.click();
      await page.mouse.move(1, 1);
    }
    else {
      await editor.press('Escape');
      frames.escape = await readEditorFrame(page);
      await page.locator(`#${profile.action}`).click();
    }
    frames.result = await readEditorFrame(page);
    samples.push({ profile, frames });
  }
  return samples;
}

const output = process.argv[2];
const group = process.argv[3] ?? 'calendar';
assert.ok(output && ['calendar', 'clock'].includes(group), 'Pass the output path and calendar or clock');
const [react, reactDOM, antd] = pinned.archives.map(readBundle);
const dayjs = readFileSync('node_modules/dayjs/dayjs.min.js', 'utf8');
assert.equal(hash(dayjs), dayjsPin.sha256);
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
  args: process.platform === 'linux' ? ['--enable-gpu', '--use-angle=vulkan'] : ['--enable-gpu']
});

try {
  const page = await browser.newPage({ locale: 'en-US', timezoneId: 'UTC' });
  const diagnostics = [];
  page.on('pageerror', error => diagnostics.push(error.message));
  page.on('console', message => {
    if (['error', 'warning'].includes(message.type())) diagnostics.push(message.text());
  });
  const capture = group === 'clock' ? captureClocks : captureDateRanges;
  const samples = await capture(page, [react, reactDOM, dayjs, antd]);

  const reference = {
    version: pinned.version,
    revision: pinned.revision,
    react: pinned.react,
    picker: pinned.picker,
    archives: pinned.archives,
    dayjs: dayjsPin,
    browser: browser.version()
  };
  writeFileSync(output, JSON.stringify({ reference, samples, diagnostics }, null, 2) + '\n');
  console.log(`Captured ${samples.length} ${group} editor profiles.`);
}
finally {
  await browser.close();
}
