// Captures editor attributes and mount/update focus from the pinned React bundle in Chromium.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import focusReference from '../../reference/ant-design-picker-focus-reference.json'
  with { type: 'json' };

const { reference: pinned } = focusReference;
const archives = '.upstream/artifacts/';
const provenance = [
  ...pinned.archives.slice(0, 2), pinned.serverRecord, pinned.archives[2]
];

/** Records archive and script identity separately. */
function hash(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

/** Loads an unmodified bundle member and checks its pinned checksums. */
function readScript({ name, member, sha256, scriptSha256 }) {
  const archive = archives + name;
  assert.equal(hash(readFileSync(archive)), sha256, archive);
  const bytes = execFileSync('tar', ['-xOzf', archive, member], { maxBuffer: 8 * 1024 * 1024 });
  assert.equal(hash(bytes), scriptSha256, member);
  return bytes.toString();
}

const scripts = provenance.map(readScript);
const dayjs = readFileSync('node_modules/dayjs/dayjs.min.js', 'utf8');
const dayjsManifest = JSON.parse(readFileSync('node_modules/dayjs/package.json', 'utf8'));
assert.equal(dayjsManifest.version, '1.11.23');
const profiles = [
  { id: 'date', kind: 'date' },
  { id: 'datetime', kind: 'date', showTime: true },
  { id: 'date-multiple', kind: 'date', multiple: true },
  { id: 'date-time', kind: 'date-time' },
  { id: 'time', kind: 'time' },
  { id: 'time-multiple', kind: 'time', multiple: true },
  { id: 'range', kind: 'range' },
  { id: 'range-disabled-start', kind: 'range', disabled: [true, false] },
  { id: 'range-disabled-end', kind: 'range', disabled: [false, true] },
  { id: 'time-range', kind: 'time-range' },
  { id: 'time-range-disabled-start', kind: 'time-range', disabled: [true, false] },
  { id: 'range-disabled-all', kind: 'range', disabled: [true, true] },
  { id: 'date-disabled', kind: 'date', disabled: true },
  { id: 'date-default', kind: 'date', defaults: true },
  { id: 'range-default', kind: 'range', defaults: true },
  { id: 'range-custom', kind: 'range', textarea: true }
];

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
  args: process.platform === 'linux' ? ['--enable-gpu', '--use-angle=vulkan'] : ['--enable-gpu']
});

try {
  const page = await browser.newPage({
    viewport: pinned.viewport, locale: pinned.locale, timezoneId: pinned.timeZone
  });
  await page.setContent('<!doctype html><html lang="en"><button id="outside">Outside</button>');
  for (const script of scripts.slice(0, 3)) {
    await page.addScriptTag({ content: script });
  }
  await page.addScriptTag({ content: dayjs });
  await page.addScriptTag({ content: scripts[3] });
  const actualVersion = await page.evaluate(() => window.antd.version);
  assert.equal(actualVersion, pinned.version);
  const samples = [];
  for (const profile of profiles) {
    const sample = await page.evaluate(profile => {
      const { antd, React, ReactDOM, ReactDOMServer } = window;
      const { DatePicker, TimePicker } = antd;
      const sources = {
        date: DatePicker,
        'date-time': DatePicker,
        time: TimePicker,
        range: DatePicker.RangePicker,
        'time-range': TimePicker.RangePicker
      };
      const create = React.createElement;
      const recorder = document.createElement('div');
      const events = [];
      const range = profile.kind.endsWith('range');
      const outside = document.getElementById('outside');

      /** Uses the same editor for both renders, changing the options in place. */
      function makeElement(updated) {
        const options = profile.defaults && !updated ? {} : {
          autoFocus: true,
          tabIndex: updated ? 2 : 4,
          autoComplete: updated ? 'off' : 'bday'
        };
        return create(sources[profile.kind], {
          ...options,
          id: range ? { start: 'start', end: 'end' } : 'start',
          picker: profile.kind === 'date-time' ? 'time' : undefined,
          disabled: profile.disabled,
          multiple: profile.multiple,
          showTime: profile.showTime,
          components: profile.textarea ? { input: 'textarea' } : undefined,
          onFocus: (_event, info) => events.push(['focus', info.range ?? null]),
          onBlur: (_event, info) => events.push(['blur', info.range ?? null]),
          onOpenChange: open => events.push(['open', open])
        });
      }

      /** Records the serialized DOM attributes instead of reading framework props. */
      function snapshotEditors(root) {
        return [...root.querySelectorAll('input, textarea')].map(editor => ({
          tag: editor.localName,
          disabled: editor.disabled,
          tabIndex: editor.getAttribute('tabindex'),
          autoComplete: editor.getAttribute('autocomplete'),
          autoFocus: editor.hasAttribute('autofocus')
        }));
      }

      /** Records which editor owns focus and the callbacks delivered so far. */
      function interactiveFrame() {
        const editors = [...recorder.querySelectorAll('input, textarea')];
        const focused = document.activeElement;
        return {
          focus: focused === outside ? 'outside' : editors.indexOf(focused),
          editors: snapshotEditors(recorder),
          events: [...events]
        };
      }

      const ssr = document.createElement('div');
      ssr.innerHTML = ReactDOMServer.renderToString(makeElement(false));
      document.body.append(recorder);
      outside.focus();
      const reactRoot = ReactDOM.createRoot(recorder);
      ReactDOM.flushSync(() => reactRoot.render(makeElement(false)));
      const mount = interactiveFrame();
      outside.focus();
      events.length = 0;
      ReactDOM.flushSync(() => reactRoot.render(makeElement(true)));
      const update = interactiveFrame();
      ReactDOM.flushSync(() => reactRoot.unmount());
      recorder.remove();
      return { profile, server: snapshotEditors(ssr), mount, update };
    }, profile);
    samples.push(sample);
  }
  const result = {
    reference: {
      version: actualVersion,
      revision: pinned.revision,
      react: pinned.react,
      dayjs: { version: dayjsManifest.version, sha256: hash(dayjs) },
      browser: browser.version(),
      archives: provenance
    },
    samples
  };
  writeFileSync(process.argv[2], JSON.stringify(result, null, 2) + '\n');
  console.log(`Captured ${samples.length} picker editor profiles.`);
}
finally {
  await browser.close();
}
