// Records automatic alignment and manual scrolling in the published picker runtime.
import { strict as assert } from 'node:assert';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import keyboard from '../../reference/ant-design-picker-keyboard-reference.json' with { type: 'json' };
import editor from '../../reference/ant-design-picker-editor-options-reference.json' with { type: 'json' };
import {
  alignmentClock, clockAlignmentProfiles, observeClockAlignment
} from '../picker/clock-alignment-driver.ts';

const { version, revision, archives, locale, timeZone } = keyboard.reference;
const { dayjs: dayjsPin } = editor.reference;

/** Identifies the published runtime archives and their loaded JavaScript. */
function digest(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

/** Unpacks a script from the pinned npm archive after checking both digests. */
function loadScript({ name, member, sha256, scriptSha256 }) {
  const archive = '.upstream/artifacts/' + name;
  assert.equal(digest(readFileSync(archive)), sha256, archive);
  const bytes = execFileSync('tar', ['-xOzf', archive, member], { maxBuffer: 16 * 1024 ** 2 });
  assert.equal(digest(bytes), scriptSha256, member);
  return bytes.toString();
}

/** Mounts the owner with stable accepted values. The control enables scrolling after alignment. */
async function mount(page, scripts, profile, control) {
  await page.setContent('<div id="app"></div>');
  for (const content of scripts) await page.addScriptTag({ content });
  const versionSeen = await page.evaluate(({ profile, control, clock }) => {
    const { React, ReactDOM, dayjs, antd } = window;
    const { createElement: h, useState } = React;
    const range = profile.kind.endsWith('range');
    const time = profile.kind.startsWith('time');
    const Picker = time ? (range ? antd.TimePicker.RangePicker : antd.TimePicker)
      : (range ? antd.DatePicker.RangePicker : antd.DatePicker);
    const start = dayjs(clock.start);
    const end = dayjs(clock.end);
    const midnight = dayjs(clock.midnight);
    const template = range ? [start, end] : start;
    const useTemplate = ['open-template', 'disabled-template'].includes(profile.initial);
    const disableMinutes = profile.initial === 'disabled-template'
      ? () => ({ disabledMinutes: () => [16, 17] }) : undefined;

    /** Keeps accepted and proposed times at full precision. */
    function encode(value) {
      if (Array.isArray(value)) return value.map(encode);
      return value?.format('YYYY-MM-DD HH:mm:ss.SSS') ?? null;
    }

    /** Changes the panel time or scroll option through public props. */
    function Fixture() {
      const [events, setEvents] = useState([]);
      const [changeOnScroll, setScroll] = useState(!control);
      const [panel, setPanel] = useState(midnight);
      const timing = { changeOnScroll, defaultOpenValue: useTemplate ? template : undefined,
        disabledTime: disableMinutes };
      const props = {
        id: range ? { start: 'start', end: 'end' } : 'start',
        value: profile.initial === 'selected' ? template : null,
        defaultPickerValue: profile.initial === 'panel-template' ? template : undefined,
        pickerValue: profile.initial === 'live-panel' ? panel : undefined,
        needConfirm: true, previewValue: false, transitionName: '',
        classNames: { popup: { root: 'alignment-clock' } },
        ...(time ? timing : { showTime: timing }),
        onOpenChange(next) { setEvents(events => [...events, ['open', next]]); },
        onCalendarChange(next, text, info) {
          setEvents(events => [...events, ['calendar', encode(next), text, info?.range ?? null]]);
        },
        onChange(next, text) { setEvents(events => [...events, ['change', encode(next), text]]); }
      };
      return h(antd.ConfigProvider, { theme: { token: { motion: false } } },
        h('main', { style: { padding: 40 } }, h(Picker, props),
          h('button', { id: 'advance-panel', type: 'button', onClick: () => setPanel(start) },
            'Change panel time'),
          h('button', { id: 'enable-scroll', type: 'button', onClick: () => setScroll(true) },
            'Enable scroll selection'),
          h('output', { id: 'clock-events', hidden: true }, JSON.stringify(events))));
    }

    const root = ReactDOM.createRoot(document.getElementById('app'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, { profile, control, clock: alignmentClock });
  assert.equal(versionSeen, version);
}

/** Measures one owner from mount with a fresh page and never projects its callback sequence. */
async function capture(browser, scripts, profile, control) {
  const page = await browser.newPage({ viewport: alignmentClock.view, locale, timezoneId: timeZone });
  const time = new Date(alignmentClock.now);
  await page.clock.install({ time });
  await page.clock.setFixedTime(time);
  page.setDefaultTimeout(8_000);
  const diagnostics = [];
  page.on('pageerror', error => diagnostics.push(error.message));
  page.on('console', message => {
    if (['warning', 'error'].includes(message.type())) diagnostics.push(message.text());
  });
  try {
    await mount(page, scripts, profile, control);
    const frames = await observeClockAlignment(page, profile, control);
    assert.deepEqual(diagnostics, [], profile.name);
    return frames;
  }
  finally {
    await page.close();
  }
}

/** Places both complete observations next to the configuration they measure. */
function formatSample({ profile, raw, control }) {
  return [
    '      {',
    `        "profile": ${JSON.stringify(profile)},`,
    `        "raw": ${JSON.stringify(raw)},`,
    `        "control": ${JSON.stringify(control)}`,
    '      }'
  ].join('\n');
}

const output = process.argv[2];
assert.ok(output, 'Pass the capture output path');
const [react, reactDOM, antd] = archives.map(loadScript);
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
    const samples = [];
    for (const profile of clockAlignmentProfiles) {
      const raw = await capture(browser, scripts, profile, false);
      const control = await capture(browser, scripts, profile, true);
      samples.push({ profile, raw, control });
    }
    runs.push(samples);
  }
  const reference = { version, revision, archives, dayjs: dayjsPin, locale, timeZone,
    browser: browser.version(), clock: alignmentClock };
  const header = JSON.stringify(reference, null, 2).replaceAll('\n', '\n  ');
  const recordings = runs.map(samples => `    [\n${samples.map(formatSample).join(',\n')}\n    ]`);
  writeFileSync(output, `{\n  "reference": ${header},\n  "runs": [\n${recordings.join(',\n')}\n  ]\n}\n`);
}
finally {
  await browser.close();
}
