// Records key repeat, text editing and tag removal from the pinned React bundle.
import { strict as assert } from 'node:assert';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { observeSelectKeys, selectKeyOptions, selectKeyProfiles } from '../select/select-held-keys-driver.ts';
import pickerReference from '../../reference/ant-design-picker-keyboard-reference.json' with { type: 'json' };
import editorReference from '../../reference/ant-design-picker-editor-options-reference.json' with { type: 'json' };

const { version, revision, archives } = pickerReference.reference;
const { dayjs } = editorReference.reference;
const viewport = { width: 960, height: 640 };
const locale = 'en-US';
const timezoneId = 'UTC';

/** Identifies the exact archives and JavaScript used for the recording. */
function hash(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

/** Loads an official script after checking both digests. */
function readScript({ name, member, sha256, scriptSha256 }) {
  const archive = `.upstream/artifacts/${name}`;
  assert.equal(hash(readFileSync(archive)), sha256, archive);
  const bytes = execFileSync('tar', ['-xOzf', archive, member], { maxBuffer: 16 * 1024 ** 2 });
  assert.equal(hash(bytes), scriptSha256, member);
  return bytes.toString();
}

/** Mounts unmodified Select or TreeSelect and records only public callbacks. */
async function mount(page, scripts, profile) {
  await page.setContent('<main id="mount"></main>');
  for (const content of scripts) await page.addScriptTag({ content });
  const actualVersion = await page.evaluate(({ profile, options }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useState } = React;
    const events = [];
    window.takeSelectKeyEvents = () => events.splice(0);
    const Field = profile.tree ? antd.TreeSelect : antd.Select;

    /** Captures native default handling for Select editor shortcuts. */
    function onKeyDown(event) {
      events.push(['down', event.key, event.repeat]);
      if (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) {
        events.push(['shortcut', event.key, event.defaultPrevented]);
      }
    }

    const props = {
      id: 'key-editor',
      open: profile.open,
      defaultValue: profile.selected ? options.map(option => option.value) : undefined,
      components: profile.customInput ? { input: profile.customInput } : undefined,
      ...(profile.tree ? { multiple: true, treeData: options } : { mode: profile.mode, options }),
      showSearch: profile.trackCaret ? { filterOption: false } : {},
      virtual: false,
      style: { width: 240 },
      onInputKeyDown: event => events.push(['input', event.key, event.repeat]),
      onKeyDown,
      onKeyUp: profile.recordKeyUp === false ? undefined
        : event => events.push(['up', event.key, event.repeat]),
      onChange: value => events.push(['change', value]),
      onSelect: value => events.push(['select', value]),
      onDeselect: value => events.push(['deselect', value])
    };

    /** Replaces the select without replacing the callback ledger. */
    function Fixture() {
      const [key, setKey] = useState(0);
      return h(antd.ConfigProvider, { theme: { token: { motion: false } } },
        h(Field, { ...props, key }),
        h('button', { id: 'key-outside', type: 'button', onClick: () => setKey(key + 1) }, 'Outside'));
    }

    const root = ReactDOM.createRoot(document.getElementById('mount'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, { profile, options: selectKeyOptions.filter(option => profile.mode !== 'tags' || !option.disabled) });
  assert.equal(actualVersion, version);
}

const output = process.argv[2];
assert.ok(output, 'Pass the output path');
const [react, reactDOM, antd] = archives.map(readScript);
const dayjsScript = readFileSync('node_modules/dayjs/dayjs.min.js', 'utf8');
assert.equal(hash(dayjsScript), dayjs.sha256);
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
  args: process.platform === 'linux' ? ['--enable-gpu', '--use-angle=vulkan'] : ['--enable-gpu']
});

try {
  const samples = {};
  for (const profile of selectKeyProfiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId });
    const diagnostics = [];
    page.on('pageerror', error => diagnostics.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) diagnostics.push(message.text());
    });

    await mount(page, [react, reactDOM, dayjsScript, antd], profile);
    samples[profile.id] = await observeSelectKeys(page, profile);
    assert.deepEqual(diagnostics, [], profile.id);
    await page.close();
  }

  const reference = { version, revision, archives, dayjs, viewport, locale, timezoneId, browser: browser.version() };
  const entries = Object.entries(samples).map(([id, frames]) => [
    `    ${JSON.stringify(id)}: [`,
    frames.map(frame => '      ' + JSON.stringify(frame)).join(',\n'),
    '    ]'
  ].join('\n'));
  const metadata = JSON.stringify(reference, null, 2).replaceAll('\n', '\n  ');
  writeFileSync(output, `{\n  "reference": ${metadata},\n  "samples": {\n${entries.join(',\n')}\n  }\n}\n`);
}
finally {
  await browser.close();
}
