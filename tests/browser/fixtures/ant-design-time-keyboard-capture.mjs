// Records keyboard events from the public calendar and clock editors in the pinned React bundle.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import keyboardReference from '../../reference/ant-design-picker-keyboard-reference.json'
  with { type: 'json' };
import editorReference from '../../reference/ant-design-picker-editor-options-reference.json'
  with { type: 'json' };

const pinned = keyboardReference.reference;
const dayjsPin = editorReference.reference.dayjs;
const date = '2024-06-19T16:00:00Z';
const enter = [
  ['click', 'start'], ['fill', 'start', '11:15:00'], ['key', 'start', 'Enter'],
  ['fill', 'end', '19:45:00'], ['key', 'end', 'Enter']
];
const enterHeldClockRange = [
  ['focus', 'end'], ['fill', 'end', '19:45:00'], ['key', 'end', 'Enter']
];
const escapeClockRange = [
  ['click', 'start'], ['fill', 'start', '11:15:00'], ['key', 'start', 'Escape']
];
const rangeProfiles = [
  { id: 'time-range-enter', steps: enter },
  { id: 'time-range-enter-cancel', prevent: 'Enter', steps: enter },
  { id: 'time-range-enter-replace', reaction: 'replace', steps: enter },
  { id: 'time-range-enter-remove', reaction: 'remove', steps: enter },
  { id: 'date-range-time-enter', dateMode: true, steps: enter },
  { id: 'time-range-closed-enter', steps: [['focus', 'start'], ['key', 'start', 'Enter']] },
  { id: 'time-range-held-enter', open: false, steps: [['focus', 'start'], ['key', 'start', 'Enter']] },
  { id: 'time-range-held-enter-cancel', open: false, prevent: 'Enter', steps: [
    ['focus', 'start'], ['key', 'start', 'Enter']
  ] },
  { id: 'time-range-invalid-enter', steps: [
    ['click', 'end'], ['fill', 'end', '25:00:00'], ['key', 'end', 'Enter']
  ] },
  { id: 'time-range-escape', prevent: 'Escape', steps: escapeClockRange },
  { id: 'time-range-tab', needConfirm: false, steps: enter.map(step =>
    step[0] === 'key' ? ['key', step[1], 'Tab'] : step) },
  { id: 'time-range-mask-enter', mask: true, steps: [
    ['focus', 'start'], ['key', 'start', 'ArrowUp'], ['key', 'start', 'Enter'],
    ['key', 'end', 'ArrowUp'], ['key', 'end', 'Enter']
  ] },
  { id: 'time-range-held-enter-remove', open: false, disabledStart: true, reaction: 'remove',
    steps: enterHeldClockRange },
  { id: 'time-range-held-enter-remove-cancel', open: false, disabledStart: true, reaction: 'remove',
    prevent: 'Enter', steps: enterHeldClockRange },
  { id: 'time-range-escape-replace', reaction: 'replace', reactionWhen: 'rollback', steps: [
    ...escapeClockRange, ['key', 'start', 'F2']
  ] },
  { id: 'time-range-escape-remove', reaction: 'remove', reactionWhen: 'rollback',
    steps: escapeClockRange }
];
const editClock = [['click', 'start'], ['fill', 'start', '11:15:00']];
const enterClock = [...editClock, ['key', 'start', 'Enter']];
const clockProfiles = [
  { id: 'clock-enter', steps: enterClock },
  { id: 'clock-enter-cancel', prevent: 'Enter', steps: enterClock },
  { id: 'clock-enter-replace', reaction: 'replace', steps: enterClock },
  { id: 'clock-enter-remove', reaction: 'remove', steps: enterClock },
  { id: 'clock-tab', steps: [...editClock, ['key', 'start', 'Tab']] },
  { id: 'clock-escape', prevent: 'Escape', steps: [...editClock, ['key', 'start', 'Escape']] },
  { id: 'clock-closed-enter', steps: [['focus', 'start'], ['key', 'start', 'Enter']] },
  { id: 'clock-closed-enter-cancel', prevent: 'Enter', steps: [
    ['focus', 'start'], ['key', 'start', 'Enter']
  ] },
  { id: 'clock-held-remove', open: false, reaction: 'remove', steps: [
    ['focus', 'start'], ['fill', 'start', '11:15:00'], ['key', 'start', 'Enter']
  ] },
  { id: 'clock-mask-enter', mask: true, steps: [
    ['focus', 'start'], ['key', 'start', 'ArrowUp'], ['key', 'start', 'Enter']
  ] },
  { id: 'clock-textarea-key', textarea: true, steps: [['focus', 'start'], ['key', 'start', 'F2']] },
  { id: 'clock-date-mode-enter-replace', dateMode: true, reaction: 'replace', steps: enterClock },
  { id: 'clock-date-member-enter', dateMember: true, steps: enterClock },
  { id: 'clock-multiple-editor', multiple: true, steps: [
    ['holder', 'start'], ['key', 'start', 'Enter'], ['key', 'start', 'Escape']
  ] }
];
const editDate = [['click', 'start'], ['fill', 'start', '2024-06-20']];
const enterCalendarRange = [
  ...editDate, ['key', 'start', 'Enter'], ['focus', 'end'],
  ['fill', 'end', '2024-06-27'], ['key', 'end', 'Enter']
];
const tabCalendarRange = enterCalendarRange.map(step =>
  step[0] === 'key' ? ['key', step[1], 'Tab'] : step);
const escapeCalendarRange = [...editDate, ['key', 'start', 'Escape']];
const calendarProfiles = [
  { id: 'calendar-range-enter-replace', reaction: 'replace', steps: [
    ...enterCalendarRange, ['key', 'end', 'F2']
  ] },
  { id: 'calendar-range-enter-remove', reaction: 'remove', steps: enterCalendarRange },
  { id: 'calendar-range-textarea-tab-replace', textarea: true, reaction: 'replace', steps: [
    ...tabCalendarRange, ['focus', 'end'], ['key', 'end', 'F2']
  ] },
  { id: 'calendar-range-tab-remove', reaction: 'remove', steps: tabCalendarRange },
  { id: 'calendar-range-escape-replace', reaction: 'replace', reactionWhen: 'rollback', steps: [
    ...escapeCalendarRange, ['key', 'start', 'F2']
  ] },
  { id: 'calendar-range-escape-remove', reaction: 'remove', reactionWhen: 'rollback',
    steps: escapeCalendarRange },
  { id: 'calendar-range-key-remove', reaction: 'remove', reactionWhen: 'Escape',
    steps: escapeCalendarRange },
  { id: 'calendar-range-held-enter-remove', open: false, disabledStart: true,
    reaction: 'remove', steps: [
      ['focus', 'end'], ['fill', 'end', '2024-06-27'], ['key', 'end', 'Enter']
    ] },
  { id: 'calendar-range-mask-enter-replace', mask: true, disabledStart: true,
    reaction: 'replace', steps: [
      ['focus', 'end'], ['key', 'end', 'ArrowUp'], ['key', 'end', 'Enter'], ['key', 'end', 'F2']
    ] },
  { id: 'calendar-range-datetime-enter-replace', showTime: true, reaction: 'replace', steps: [
    ['click', 'start'], ['fill', 'start', '2024-06-20 18:14:15'], ['key', 'start', 'Tab'],
    ['fill', 'end', '2024-06-27 19:15:16'], ['key', 'end', 'Enter']
  ] }
];

/** Checks the bytes of the official archive and its script before using the bundle. */
function readBundle({ name, member, sha256, scriptSha256 }) {
  const archive = `.upstream/artifacts/${name}`;
  assert.equal(hash(readFileSync(archive)), sha256, archive);
  const bytes = execFileSync('tar', ['-xOzf', archive, member], { maxBuffer: 16 * 1024 ** 2 });
  assert.equal(hash(bytes), scriptSha256, member);
  return bytes.toString();
}

/** Uses the same digest for unpacked bundles and their source archives. */
function hash(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

/** Mounts a fresh owner with the original values for the calendar or clock editor. */
async function mount(page, scripts, profile) {
  await page.goto('about:blank');
  await page.setContent('<div id="root"></div>');
  for (const content of scripts) await page.addScriptTag({ content });
  const version = await page.evaluate(profile => {
    const { antd, dayjs, React, ReactDOM } = window;
    const { createElement: h, useState } = React;
    const events = [];
    const Family = !profile.time || profile.dateMode || profile.dateMember
      ? antd.DatePicker : antd.TimePicker;
    let Picker = Family;
    if (profile.range) {
      Picker = Family.RangePicker;
    }
    else if (profile.dateMember) {
      Picker = Family.TimePicker;
    }
    const values = profile.time
      ? [dayjs('2024-06-19 10:00:00'), dayjs('2024-06-19 18:00:00')]
      : [dayjs('2024-06-19 15:26:37'), dayjs('2024-06-22 17:28:39')];
    const defaultValue = profile.range || profile.multiple ? values : values[0];
    const id = profile.range ? { start: 'probe-start', end: 'probe-end' } : 'probe-start';
    const textFormat = profile.time ? 'HH:mm:ss'
      : profile.showTime ? 'YYYY-MM-DD HH:mm:ss' : 'YYYY-MM-DD';
    const initialTexts = values.map(value => value.format(textFormat));
    const format = profile.mask ? { format: textFormat, type: 'mask' } : textFormat;
    window.takeRangeKeys = () => events.splice(0);

    /** Changes the owner before the picker finishes delivering the current event. */
    function Fixture() {
      const [revision, setRevision] = useState(0);
      const [mounted, setMounted] = useState(true);

      /** Applies the configured reaction on the event selected by the profile. */
      function reactToEvent(event) {
        if (event !== (profile.reactionWhen ?? 'change')) return;
        if (profile.reaction === 'replace') ReactDOM.flushSync(() => setRevision(1));
        if (profile.reaction === 'remove') ReactDOM.flushSync(() => setMounted(false));
      }

      return h(antd.ConfigProvider, { theme: { token: { motion: false } } },
        h('form', { onSubmit: event => { event.preventDefault(); events.push(['submit']); } },
          mounted && h(Picker, {
            id, defaultValue, format, multiple: profile.multiple,
            picker: profile.dateMode ? 'time' : undefined,
            showTime: profile.showTime, disabled: profile.disabledStart ? [true, false] : undefined,
            open: profile.open, needConfirm: profile.needConfirm,
            previewValue: profile.multiple ? false : undefined,
            components: profile.textarea ? { input: 'textarea' } : undefined,
            panelRender: panel => h('div', { id: 'probe-panel' }, panel),
            onCalendarChange: (_, text, info) => {
              events.push(['calendar', text, info.range ?? null]);
              const rollback = profile.reactionWhen === 'rollback' && Array.isArray(text)
                && text[0] === initialTexts[0] && text[1] === initialTexts[1];
              if (rollback) reactToEvent('rollback');
            },
            onOpenChange: open => events.push(['open', open]),
            onChange: (_, text) => {
              events.push(['change', text]);
              reactToEvent('change');
            },
            onKeyDown: (...args) => {
              const [event] = args;
              const input = event.currentTarget;
              events.push(['key', event.key, input.id, input.localName, event.defaultPrevented,
                input.value, revision, args.length, event.nativeEvent.isComposing]);
              if (event.key === profile.prevent) event.preventDefault();
              reactToEvent(event.key);
            }
          }),
          h('button', { id: 'probe-outside', type: 'button' }, 'Outside')));
    }

    const root = ReactDOM.createRoot(document.getElementById('root'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, profile);
  assert.equal(version, pinned.version);
}

/** Performs a browser action and collects the events and DOM after layout and focus settle. */
async function recordFrame(page, profile, step) {
  const [action, field, value] = step;
  const editor = page.locator(profile.multiple ? '.ant-picker-multiple-input' : `#probe-${field}`);
  switch (action) {
    case 'initial': break;
    case 'focus': await editor.focus(); break;
    case 'click': await editor.click(); break;
    case 'fill': await editor.fill(value); break;
    case 'key': await editor.press(value); break;
    case 'holder': await page.locator('.ant-picker-multiple').click(); break;
    default: throw new Error(`Unexpected keyboard action ${action}`);
  }
  const frame = await page.evaluate(async () => {
    for (let frame = 0; frame < 5; frame++) {
      await new Promise(resolve => requestAnimationFrame(resolve));
    }
    const editors = document.querySelectorAll('#probe-start, #probe-end, .ant-picker-multiple-input');
    return {
      focused: document.activeElement?.id || document.activeElement?.localName,
      open: Boolean(document.querySelector('.ant-picker-dropdown:not(.ant-picker-dropdown-hidden)')),
      values: Array.from(editors, editor => editor.value),
      events: window.takeRangeKeys()
    };
  });
  return { step, ...frame };
}

const output = process.argv[2];
const group = process.argv[3] ?? 'range';
const groups = { range: rangeProfiles, clock: clockProfiles, calendar: calendarProfiles };
assert.ok(output && Object.hasOwn(groups, group), 'Pass the output path and range, clock, or calendar');
const [react, reactDOM, antd] = pinned.archives.map(readBundle);
const dayjs = readFileSync('node_modules/dayjs/dayjs.min.js', 'utf8');
assert.equal(hash(dayjs), dayjsPin.sha256);
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
  args: process.platform === 'linux' ? ['--enable-gpu', '--use-angle=vulkan'] : ['--enable-gpu']
});

try {
  const { viewport, locale, timeZone: timezoneId } = pinned;
  const page = await browser.newPage({ viewport, locale, timezoneId });
  const today = new Date(date);
  await page.clock.setFixedTime(today);
  const diagnostics = [];
  page.on('pageerror', error => diagnostics.push(error.message));
  page.on('console', message => {
    if (['warning', 'error'].includes(message.type())) diagnostics.push(message.text());
  });
  const samples = [];
  for (const { steps, ...profile } of groups[group]) {
    const options = group === 'calendar' ? { ...profile, range: true }
      : { ...profile, [group]: true, time: true };
    await mount(page, [react, reactDOM, dayjs, antd], options);
    const frames = [];
    for (const step of [['initial', 'start'], ...steps]) {
      frames.push(await recordFrame(page, options, step));
    }
    samples.push({ profile: options, frames });
  }
  const reference = {
    version: pinned.version, revision: pinned.revision, react: pinned.react, picker: pinned.picker,
    archives: pinned.archives, dayjs: dayjsPin, date, viewport, locale, timezoneId,
    browser: browser.version()
  };
  writeFileSync(output, JSON.stringify({ reference, samples, diagnostics }, null, 2) + '\n');
  console.log(`Captured ${samples.length} ${group} keyboard profiles.`);
}
finally {
  await browser.close();
}
