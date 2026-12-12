// Records direct and inherited status classes in the published Ant Design controls.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { directControlStatusClasses } from '../form-status-metrics.ts';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';

const controlPrefixes = {
  mentions: 'ant-mentions', number: 'ant-input-number', select: 'ant-select',
  tree: 'ant-select', cascader: 'ant-select', autocomplete: 'ant-select', date: 'ant-picker',
  range: 'ant-picker', time: 'ant-picker', 'time-range': 'ant-picker', transfer: 'ant-transfer',
  addon: 'ant-space-addon'
};

const profiles = [
  { id: 'local-success', status: 'success' },
  { id: 'local-validating', status: 'validating' },
  { id: 'local-warning', status: 'warning' },
  { id: 'local-error', status: 'error' },
  { id: 'empty-without-status', status: '' },
  { id: 'inherit-error', context: 'error' },
  { id: 'empty-under-error', context: 'error', status: '' },
  { id: 'success-under-error', context: 'error', status: 'success' },
  { id: 'empty-under-warning', context: 'warning', status: '' },
  { id: 'validating-under-success', context: 'success', status: 'validating' },
  { id: 'empty-under-validating', context: 'validating', status: '' },
  { id: 'inherit-empty', context: '' }
];

/** Keeps the same React fields mounted as the local and Form.Item props change. */
async function renderProfile(page, profile) {
  await page.evaluate(({ context, status }) => {
    const { React, ReactDOM, antd } = window;
    const host = document.getElementById('root');
    const root = window.statusRoot ??= ReactDOM.createRoot(host);
    const element = React.createElement;
    const { Form, DatePicker, TimePicker, Space } = antd;

    /** Supplies visual Form.Item context for each component through its normal public props. */
    function control(name, Component, children) {
      return element(Form.Item, {
        key: name, className: `status-control-${name}`, validateStatus: context
      }, element(Component, { status }, children));
    }

    ReactDOM.flushSync(() => root.render(element(Form, null,
      control('mentions', antd.Mentions),
      control('number', antd.InputNumber),
      control('select', antd.Select),
      control('tree', antd.TreeSelect),
      control('cascader', antd.Cascader),
      control('autocomplete', antd.AutoComplete),
      control('date', DatePicker),
      control('range', DatePicker.RangePicker),
      control('time', TimePicker),
      control('time-range', TimePicker.RangePicker),
      control('transfer', antd.Transfer),
      control('addon', Space.Addon, 'Status addon')
    )));
  }, profile);
}

/** Replays the updates in a fresh document and records the published status classes. */
async function capture(browser, scripts) {
  const { version, locale, timeZone: timezoneId } = antDesignReactReference;
  const page = await browser.newPage({ locale, timezoneId });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error' || message.type() === 'warning') {
      errors.push(message.text());
    }
  });
  try {
    await page.setContent('<div id="root"></div>');
    for (const content of scripts) {
      await page.addScriptTag({ content });
    }
    assert.equal(await page.evaluate(() => window.antd.version), version);

    const cases = [];
    for (const profile of profiles) {
      await renderProfile(page, profile);
      const classes = await page.evaluate(directControlStatusClasses, controlPrefixes);
      cases.push({ profile, classes });
    }
    assert.deepEqual(errors, []);
    return cases;
  }
  finally {
    await page.close();
  }
}

const output = process.argv[2];
assert.ok(output, 'Pass the reference output path');
const { version, revision, archives, locale, timeZone } = antDesignReactReference;
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
  args: process.platform === 'linux' ? ['--enable-gpu', '--use-angle=vulkan'] : ['--enable-gpu']
});
try {
  const cases = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), cases);
  const reference = { version, revision, archiveSha256: archives[2].sha256,
    locale, timeZone, repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, controlPrefixes, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
