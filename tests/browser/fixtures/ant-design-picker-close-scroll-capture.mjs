// Records clock scroll around popup closure in the official React build.
import { strict as assert } from 'node:assert';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import keyboardReference from '../../reference/ant-design-picker-keyboard-reference.json' with { type: 'json' };
import editorReference from '../../reference/ant-design-picker-editor-options-reference.json' with { type: 'json' };
import { observePickerCloseScroll, pickerCloseScrollProfiles } from '../picker/picker-close-scroll-driver.ts';

const { version, revision, archives, locale, timeZone: timezoneId } = keyboardReference.reference;
const { dayjs: dayjsPin } = editorReference.reference;
const viewport = { width: 1120, height: 720 };

/** Identifies each script used for the reference capture. */
function digest(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

/** Reads a script only after checking the npm archive and its extracted bytes. */
function readScript({ name, member, sha256, scriptSha256 }) {
  const archive = `.upstream/artifacts/${name}`;
  assert.equal(digest(readFileSync(archive)), sha256, archive);
  const bytes = execFileSync('tar', ['-xOzf', archive, member], { maxBuffer: 16 * 1024 ** 2 });
  assert.equal(digest(bytes), scriptSha256, member);
  return bytes.toString();
}

/** Mounts the equivalent picker owner with controlled open and time values. */
async function mount(page, scripts, profile) {
  await page.setContent('<div id="mount"></div>');
  for (const content of scripts) await page.addScriptTag({ content });
  const actual = await page.evaluate(profile => {
    const { React, ReactDOM, dayjs, antd } = window;
    const { createElement: h, useState } = React;
    const range = profile.kind === 'range' || profile.kind === 'time-range';
    const clock = profile.kind === 'time' || profile.kind === 'time-range';
    const Field = clock ? (range ? antd.TimePicker.RangePicker : antd.TimePicker)
      : (range ? antd.DatePicker.RangePicker : antd.DatePicker);
    const start = dayjs('2024-06-19T08:09:10');
    const end = dayjs('2024-06-24T18:19:20');
    const value = range ? [start, end] : start;
    const format = clock ? 'HH:mm:ss' : 'YYYY-MM-DD HH:mm:ss';
    const motion = profile.gesture !== 'same-task';

    /** Preserves the fixture's accepted value while recording any proposed values. */
    function encode(value) {
      if (Array.isArray(value)) return value.map(encode);
      return dayjs.isDayjs(value) ? value.format('YYYY-MM-DD HH:mm:ss') : null;
    }

    /** Updates only the owner state and callback ledger. */
    function Fixture() {
      const [open, setOpen] = useState(false);
      const [events, setEvents] = useState([]);
      const showTime = { minuteStep: 1, changeOnScroll: motion };
      const props = {
        open, value, needConfirm: true, previewValue: false,
        id: range ? { start: 'start', end: 'end' } : 'start', format,
        ...(clock ? showTime : { showTime }),
        transitionName: motion ? 'audit-scroll-exit' : '',
        classNames: { popup: { root: 'lifetime-audit' } },
        onOpenChange(next) {
          setEvents(events => [...events, ['open', next]]);
          setOpen(next);
        },
        onChange(next, text) {
          setEvents(events => [...events, ['change', encode(next), text]]);
        },
        onCalendarChange(next, text, info) {
          setEvents(events => [...events, ['calendar', encode(next), text, info?.range ?? null]]);
        }
      };
      return h('div', { style: { padding: 40 } }, h(Field, props),
        h('button', { type: 'button', 'data-reopen-action': 'close', onClick: () => setOpen(false) }, 'Close'),
        h('output', { id: 'picker-reopen-scroll-events', hidden: true }, JSON.stringify(events)));
    }

    const root = ReactDOM.createRoot(document.getElementById('mount'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, profile);
  assert.equal(actual, version);
}

/** Places each unprojected snapshot on one line so the two runs can be compared. */
function encodeSample(sample) {
  const frames = Object.entries(sample).map(([key, frame]) =>
    `        ${JSON.stringify(key)}: ${JSON.stringify(frame)}`);
  return `      {\n${frames.join(',\n')}\n      }`;
}

const output = process.argv[2];
assert.ok(output, 'Pass the output path');
const [react, reactDOM, antd] = archives.map(readScript);
const dayjs = readFileSync('node_modules/dayjs/dayjs.min.js', 'utf8');
assert.equal(digest(dayjs), dayjsPin.sha256);
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
  args: process.platform === 'linux' ? ['--enable-gpu', '--use-angle=vulkan'] : ['--enable-gpu']
});

try {
  const runs = [];
  for (let pass = 0; pass < 2; pass++) {
    const samples = [];
    for (const profile of pickerCloseScrollProfiles) {
      const page = await browser.newPage({ viewport, locale, timezoneId });
      const diagnostics = [];
      page.on('pageerror', error => diagnostics.push(error.message));
      page.on('console', message => {
        if (['warning', 'error'].includes(message.type())) diagnostics.push(message.text());
      });
      await mount(page, [react, reactDOM, dayjs, antd], profile);
      const frames = await observePickerCloseScroll(page, profile);
      assert.deepEqual(diagnostics, [], `${profile.kind}/${profile.gesture}`);
      samples.push({ profile, ...frames });
      await page.close();
    }
    runs.push(samples);
  }
  const metadata = { version, revision, archives, dayjs: dayjsPin, viewport, locale, timezoneId,
    browser: browser.version() };
  // Keep the full callback sequences for both runs. Pending selections can settle in different frames.
  const header = JSON.stringify(metadata, null, 2).replaceAll('\n', '\n  ');
  const recordings = runs.map(samples => `    [\n${samples.map(encodeSample).join(',\n')}\n    ]`);
  writeFileSync(output, `{\n  "reference": ${header},\n  "runs": [\n${recordings.join(',\n')}\n  ]\n}\n`);
}
finally {
  await browser.close();
}
