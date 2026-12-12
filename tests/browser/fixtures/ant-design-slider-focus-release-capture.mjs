// Captures the timing and visibility of the published Slider after mouseup.
import { strict as assert } from 'node:assert';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import keyboard from '../../reference/ant-design-picker-keyboard-reference.json' with { type: 'json' };
import editor from '../../reference/ant-design-picker-editor-options-reference.json' with { type: 'json' };
import {
  observeSliderFocusRelease, sliderFocusReleaseCases
} from '../slider/slider-focus-release-driver.ts';

const { version, revision, archives, locale, timeZone } = keyboard.reference;
const { dayjs: dayjsPin } = editor.reference;
const viewport = { width: 1000, height: 720 };

/** Identifies the original archives and scripts loaded into the page. */
function digest(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

/** Reads the verified browser bundle from a pinned npm archive. */
function readScript({ name, member, sha256, scriptSha256 }) {
  const file = '.upstream/artifacts/' + name;
  assert.equal(digest(readFileSync(file)), sha256, name);
  const bytes = execFileSync('tar', ['-xOzf', file, member], { maxBuffer: 16 * 1024 ** 2 });
  assert.equal(digest(bytes), scriptSha256, member);
  return bytes.toString();
}

/** Provides a real button to deliver a mouseup without transferring focus. */
async function mount(page, scripts, sample) {
  await page.setContent('<div id="app"></div>');
  for (const content of scripts) await page.addScriptTag({ content });
  const actual = await page.evaluate(sample => {
    const { React, ReactDOM, antd } = window;
    const h = React.createElement;
    const range = sample.mode !== 'single';
    const tooltip = {
      arrow: false,
      open: sample.mode === 'pinned' ? true : undefined,
      formatter: sample.action === 'drag' ? () => 'Dragged value' : undefined
    };
    const slider = h(antd.Slider, {
      range,
      defaultValue: range ? [25, 75] : 25,
      ariaLabelForHandle: range ? ['Lower', 'Upper'] : 'Value',
      tooltip
    });
    const fixture = h('section', { style: { padding: 120 } },
      h(antd.ConfigProvider, { theme: { token: { motion: false } } },
        h('div', { id: 'slider-release-stage', style: { width: 350 } }, slider)),
      h('button', { id: 'release-target', type: 'button', style: { marginTop: 100 },
        onMouseDown: event => event.preventDefault() }, 'Release without moving focus'));
    const root = ReactDOM.createRoot(document.getElementById('app'));
    ReactDOM.flushSync(() => root.render(fixture));
    return antd.version;
  }, sample);
  assert.equal(actual, version);
}

/** Runs one interaction in a fresh page and checks browser diagnostics. */
async function capture(browser, scripts, sample) {
  const page = await browser.newPage({ viewport, locale, timezoneId: timeZone });
  page.setDefaultTimeout(8_000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (['warning', 'error'].includes(message.type())) errors.push(message.text());
  });
  try {
    await mount(page, scripts, sample);
    const steps = await observeSliderFocusRelease(page, sample);
    assert.deepEqual(errors, [], sample.id);
    return { sample: sample.id, steps };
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
  const runs = [];
  for (let run = 0; run < 2; run++) {
    const cases = [];
    for (const sample of sliderFocusReleaseCases) cases.push(await capture(browser, scripts, sample));
    runs.push(cases);
  }
  assert.deepEqual(runs[0], runs[1]);
  const reference = { version, revision, rcSlider: '1.1.1', archives, dayjs: dayjsPin,
    locale, timeZone, viewport, browser: browser.version(), repeat: runs.length };
  const header = JSON.stringify(reference, null, 2).replaceAll('\n', '\n  ');
  const cases = runs[0].map(sample => '    ' + JSON.stringify(sample)).join(',\n');
  writeFileSync(output, `{\n  "reference": ${header},\n  "cases": [\n${cases}\n  ]\n}\n`);
}
finally {
  await browser.close();
}
