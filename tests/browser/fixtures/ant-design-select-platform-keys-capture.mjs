// Captures rc-select keyboard behavior through the official Ant Design component wrappers.
import { strict as assert } from 'node:assert';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import keyboard from '../../reference/ant-design-picker-keyboard-reference.json' with { type: 'json' };
import editor from '../../reference/ant-design-picker-editor-options-reference.json' with { type: 'json' };
import {
  escapeKeyFields, observeEscapeKeys, observePlatformKeys, platformKeyFields, platformKeyOptions,
  platformVersions, setPlatformVersion
} from '../select/select-platform-keys-driver.ts';

const { version, revision, archives, locale, timeZone } = keyboard.reference;
const { dayjs: dayjsPin } = editor.reference;
const viewport = { width: 960, height: 640 };

/** Identifies the published archive and the script read from it. */
function digest(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

/** Verifies the selected UMD script before using it as a reference. */
function loadScript({ name, member, sha256, scriptSha256 }) {
  const path = `.upstream/artifacts/${name}`;
  assert.equal(digest(readFileSync(path)), sha256, name);
  const bytes = execFileSync('tar', ['-xOzf', path, member], { maxBuffer: 16 * 1024 ** 2 });
  assert.equal(digest(bytes), scriptSha256, member);
  return bytes.toString();
}

/** Mounts one unmodified field with public callbacks and the same options as the Svelte fixture. */
async function mount(page, scripts, field, appVersion) {
  await page.setContent('<main id="mount"></main>');
  await page.evaluate(setPlatformVersion, appVersion);
  for (const content of scripts) await page.addScriptTag({ content });
  const actualVersion = await page.evaluate(({ field, options }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useState } = React;

    /** Prints the ordered public callback trace for the shared browser driver. */
    function Fixture() {
      const [events, setEvents] = useState([]);

      /** Appends one callback without changing the component's state or selected value. */
      function record(...entry) {
        setEvents(previous => [...previous, entry]);
      }

      /** Distinguishes the input and root phases and exercises an editor hook stopping Escape. */
      function recordKey(phase, event) {
        if (event.key === 'Escape') {
          const editor = document.getElementById('platform-editor');
          const root = editor?.closest('.ant-select');
          const target = event.currentTarget === editor ? 'editor'
            : event.currentTarget === root ? 'root' : 'other';
          record(phase, 'Escape', event.defaultPrevented, target);
          if (phase === 'input' && window.stopChoiceEscape) event.stopPropagation();
        }
        else if (event.key === 'n' || event.key === 'p') {
          record(phase, event.key, event.defaultPrevented);
        }
      }

      const autocomplete = field.startsWith('complete');
      const customEditor = field.includes('-custom');
      const Field = autocomplete ? antd.AutoComplete : antd.Select;
      const props = {
        id: 'platform-editor',
        options,
        style: { width: 240 },
        virtual: false,
        defaultActiveFirstOption: !customEditor,
        components: customEditor ? { input: 'input' } : undefined,
        popupRender: field.endsWith('-popup') ? () => 'Replacement' : undefined,
        ...(autocomplete ? { backfill: true } : { showSearch: true }),
        onInputKeyDown: event => recordKey('input', event),
        onKeyDown: event => recordKey('down', event),
        onKeyUp: event => recordKey('up', event),
        onActive: value => record('active', value),
        onSelect: value => record('select', value),
        onChange: value => record('change', value),
        onOpenChange: open => record('open', open)
      };

      return h(antd.ConfigProvider, { theme: { token: { motion: false } } },
        h(Field, props), h('output', { id: 'platform-events', hidden: true }, JSON.stringify(events)));
    }

    const root = ReactDOM.createRoot(document.getElementById('mount'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, { field, options: platformKeyOptions });
  assert.equal(actualVersion, version);
}

/** Records each editor on a fresh page with the selected sequence of keys. */
async function capture(browser, scripts, escape) {
  const samples = {};
  const fields = escape ? escapeKeyFields : platformKeyFields;
  const platforms = escape ? [['linux', platformVersions.linux]] : Object.entries(platformVersions);
  for (const [platform, appVersion] of platforms) {
    for (const field of fields) {
      const page = await browser.newPage({ viewport, locale, timezoneId: timeZone });
      page.setDefaultTimeout(8000);
      const diagnostics = [];
      page.on('pageerror', error => diagnostics.push(error.message));
      page.on('console', message => {
        if (['error', 'warning'].includes(message.type())) diagnostics.push(message.text());
      });
      try {
        await mount(page, scripts, field, appVersion);
        const key = escape ? field : `${platform}-${field}`;
        samples[key] = escape ? await observeEscapeKeys(page, field) : await observePlatformKeys(page);
        assert.deepEqual(diagnostics, [], key);
      }
      finally {
        await page.close();
      }
    }
  }
  return samples;
}

const output = process.argv[2];
assert.ok(output, 'Pass the output path');
const escape = process.argv[3] === 'escape';
const [react, reactDOM, antd] = archives.map(loadScript);
const dayjs = readFileSync('node_modules/dayjs/dayjs.min.js', 'utf8');
assert.equal(digest(dayjs), dayjsPin.sha256);
const scripts = [react, reactDOM, dayjs, antd];
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
  args: process.platform === 'linux' ? ['--enable-gpu', '--use-angle=vulkan'] : ['--enable-gpu']
});
try {
  const samples = await capture(browser, scripts, escape);
  assert.deepEqual(await capture(browser, scripts, escape), samples);
  const reference = { version, revision, archives, dayjs: dayjsPin,
    viewport, locale, timeZone, browser: browser.version(), repeat: 2 };
  const metadata = JSON.stringify(reference, null, 2).replaceAll('\n', '\n  ');
  const entries = Object.entries(samples).map(([key, frames]) => [
    `    ${JSON.stringify(key)}: [`, frames.map(frame => `      ${JSON.stringify(frame)}`).join(',\n'),
    '    ]'
  ].join('\n'));
  writeFileSync(output, `{\n  "reference": ${metadata},\n  "samples": {\n${entries.join(',\n')}\n  }\n}\n`);
}
finally {
  await browser.close();
}
