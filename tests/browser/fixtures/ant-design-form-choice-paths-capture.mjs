// Records named checkable groups in a keyed Form.List from the published Ant Design bundle.
import { strict as assert } from 'node:assert';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import keyboard from '../../reference/ant-design-picker-keyboard-reference.json' with { type: 'json' };
import editor from '../../reference/ant-design-picker-editor-options-reference.json' with { type: 'json' };
import { observeFormChoicePaths } from '../form/form-choice-paths-driver.ts';

const { version, revision, archives, locale, timeZone } = keyboard.reference;
const { dayjs: dayjsPin } = editor.reference;
const viewport = { width: 1000, height: 760 };

/** Identifies the pinned archives and their browser scripts. */
function digest(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

/** Verifies the exact archive and bundle before adding it to the page. */
function readScript({ name, member, sha256, scriptSha256 }) {
  const file = '.upstream/artifacts/' + name;
  assert.equal(digest(readFileSync(file)), sha256, name);
  const bytes = execFileSync('tar', ['-xOzf', file, member], { maxBuffer: 16 * 1024 ** 2 });
  assert.equal(digest(bytes), scriptSha256, member);
  return bytes.toString();
}

/** Uses standard React Form.Item injection with authored and options-based groups. */
async function mount(page, scripts) {
  await page.setContent('<div id="app"></div>');
  for (const content of scripts) await page.addScriptTag({ content });
  const actual = await page.evaluate(() => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useState } = React;
    const { Form, Checkbox, Radio, ConfigProvider } = antd;
    const theme = { token: { motion: false } };
    const initialValues = {
      rows: [{ flags: [0], tone: 0 }, { flags: [false], tone: 'auto' }]
    };
    const flagsOptions = [
      { value: 0, label: 'Zero flag' }, { value: false, label: 'False flag', id: 'option-flag' }
    ];
    const toneOptions = [
      { value: 0, label: 'Zero mode' }, { value: false, label: 'False mode', id: 'option-tone' },
      { value: 'auto', label: 'Auto mode' }
    ];

    /** Renders model operations and observes the original callback after Form.Item writes. */
    function Fixture() {
      const [form] = Form.useForm();
      const [events, setEvents] = useState([]);
      const [submitted, setSubmitted] = useState('');

      /** Records the typed callback value and the value currently stored at the row path. */
      function record(index, field, value) {
        const current = form.getFieldValue(['rows', index, field]);
        setEvents(previous => [...previous, [index, field, value, current]]);
      }

      /** Reuses each field's row key as its path index changes. */
      function renderRow(row) {
        const authored = row.key === 0;
        return h('section', { key: row.key, 'data-choice-row': row.key, 'data-choice-index': row.name },
          h(Form.Item, { name: [row.name, 'flags'], label: `Flags ${row.key}` },
            h(Checkbox.Group, {
              options: authored ? undefined : flagsOptions,
              onChange: value => record(row.name, 'flags', value)
            },
            h(Checkbox, { value: 0 }, 'Zero flag'),
            h(Checkbox, { value: false, id: 'authored-flag' }, 'False flag'))),
          h(Form.Item, { name: [row.name, 'tone'], label: `Tone ${row.key}`,
            rules: [{ required: true }] },
            h(Radio.Group, {
              options: authored ? undefined : toneOptions,
              onChange: event => record(row.name, 'tone', event.target.value)
            },
            h(Radio, { value: 0 }, 'Zero mode'),
            h(Radio.Button, { value: false, id: 'authored-tone' }, 'False mode'),
            h(Radio, { value: 'auto' }, 'Auto mode'))));
      }

      return h('section', { id: 'form-choice-paths-fixture' },
        h(ConfigProvider, { theme },
          h(Form, { form, name: 'choices', initialValues,
            onFinish: value => setSubmitted(JSON.stringify(value)) },
          h(Form.List, { name: 'rows' }, (rows, operations) => h(React.Fragment, null,
            ...rows.map(renderRow),
            h('button', { id: 'choice-move', type: 'button', onClick: () => operations.move(1, 0) },
              'Move row'))),
          h('button', { id: 'choice-submit', type: 'submit' }, 'Submit choices'),
          h(Form.Item, { noStyle: true, shouldUpdate: true }, () => h(
            'output', { id: 'choice-model', hidden: true }, JSON.stringify(form.getFieldsValue(true))
          )))),
        h('button', { id: 'choice-write', type: 'button',
          onClick: () => form.setFieldValue(['rows', 0, 'flags'], [false, 0]) }, 'Write flags'),
        h('button', { id: 'choice-reset', type: 'button',
          onClick: () => form.resetFields([['rows', 0, 'flags'], ['rows', 1, 'tone']]) }, 'Reset two paths'),
        h('output', { id: 'choice-events', hidden: true }, JSON.stringify(events)),
        h('output', { id: 'choice-submitted', hidden: true }, submitted));
    }

    const root = ReactDOM.createRoot(document.getElementById('app'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  });
  assert.equal(actual, version);
}

/** Captures a separate mount and fails on unexpected browser diagnostics. */
async function capture(browser, scripts) {
  const page = await browser.newPage({ viewport, locale, timezoneId: timeZone });
  page.setDefaultTimeout(8_000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (['warning', 'error'].includes(message.type())) errors.push(message.text());
  });
  try {
    await mount(page, scripts);
    const steps = await observeFormChoicePaths(page);
    assert.deepEqual(errors, []);
    return steps;
  }
  finally {
    await page.close();
  }
}

const output = process.argv[2];
assert.ok(output, 'Pass the output path');
const [react, reactDOM, antd] = archives.map(readScript);
const dayjs = readFileSync('node_modules/dayjs/dayjs.min.js', 'utf8');
assert.equal(digest(dayjs), dayjsPin.sha256);
const scripts = [react, reactDOM, dayjs, antd];
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
  args: process.platform === 'linux' ? ['--enable-gpu', '--use-angle=vulkan'] : ['--enable-gpu']
});
try {
  const first = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), first);
  const reference = { version, revision, archives, dayjs: dayjsPin,
    locale, timeZone, viewport, browser: browser.version(), repeat: 2 };
  const header = JSON.stringify(reference, null, 2).replaceAll('\n', '\n  ');
  const steps = first.map(step => '    ' + JSON.stringify(step)).join(',\n');
  writeFileSync(output, `{\n  "reference": ${header},\n  "steps": [\n${steps}\n  ]\n}\n`);
}
finally {
  await browser.close();
}
