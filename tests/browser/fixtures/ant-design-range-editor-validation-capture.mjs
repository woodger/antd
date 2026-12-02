// Captures each date range editor's validation across focus and value changes in React.
import assert from 'node:assert/strict';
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

/** Loads a fresh controlled RangePicker and records proposals separately from displayed text. */
async function mount(page, scripts, preserveInvalidOnBlur) {
  await page.goto('about:blank');
  await page.setContent('<div id="root"></div>');
  for (const content of scripts) await page.addScriptTag({ content });
  const version = await page.evaluate(preserve => {
    const { antd, dayjs, React, ReactDOM } = window;
    const { createElement: h, useState } = React;
    let changes = 0;
    let drafts = 0;

    /** The replacement button changes the accepted range without submitting either editor. */
    function Fixture() {
      const [value, setValue] = useState([dayjs('2026-10-10'), dayjs('2026-10-20')]);
      const replace = () => setValue([dayjs('2028-02-29'), dayjs('2028-03-05')]);
      return h(antd.ConfigProvider, { theme: { token: { motion: false } } },
        h('div', null,
          h(antd.DatePicker.RangePicker, {
            id: { start: 'start', end: 'end' }, value, preserveInvalidOnBlur: preserve,
            onChange: next => {
              changes++;
              setValue(next);
            },
            onCalendarChange: () => { drafts++; }
          }),
          h('button', { id: 'outside' }, 'Outside'),
          h('button', { id: 'replace', onClick: replace }, 'Replace')));
    }

    // Read the live callback counts at the same point as the DOM.
    window.readRangeEvents = () => ({ changes, drafts });
    const root = ReactDOM.createRoot(document.getElementById('root'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, preserveInvalidOnBlur);
  assert.equal(version, pinned.version);
}

/** Reads values and ARIA after both React's layout work and deferred field resets settle. */
function readEditorFrame(page) {
  return page.evaluate(async () => {
    for (let frame = 0; frame < 4; frame++) {
      await new Promise(resolve => requestAnimationFrame(resolve));
    }

    const editors = ['start', 'end'].map(id => document.getElementById(id));
    return {
      texts: editors.map(editor => editor.value),
      invalid: editors.map(editor => editor.getAttribute('aria-invalid')),
      focus: document.activeElement.id,
      open: Boolean(document.querySelector('.ant-picker-dropdown:not(.ant-picker-dropdown-hidden)')),
      ...window.readRangeEvents()
    };
  });
}

const output = process.argv[2];
assert.ok(output, 'Pass the output JSON path');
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
  const samples = [];
  for (const endpoint of ['start', 'end']) {
    const editor = page.locator(`#${endpoint}`);
    const other = page.locator(endpoint === 'start' ? '#end' : '#start');
    for (const preserve of [true, false]) {
      await mount(page, [react, reactDOM, dayjs, antd], preserve);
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
  console.log(`Captured ${samples.length} date range editor profiles.`);
}
finally {
  await browser.close();
}
