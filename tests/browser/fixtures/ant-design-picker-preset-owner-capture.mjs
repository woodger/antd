// Captures callbacks and constraints from a preset or current-time action during an owner update.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  chooseOwnerCurrentTime, chooseOwnerPreset, readPresetOwner
} from '../picker/picker-preset-owner-driver.ts';

const { version, locale, timeZone } = antDesignReactReference;
const viewport = { width: 1000, height: 720 };
const currentTime = process.argv[3] === 'current';
const fixedTime = new Date(currentTime ? '2024-06-19T12:34:56.789Z' : '2024-06-19T12:34:56Z');
const presetProfiles = [
  ['range', 'replace'],
  ['range', 'accept'],
  ['range', 'unmount-calendar'],
  ['range', 'unmount-change'],
  ['range', 'replace-and-unmount'],
  ['range', 'require-start'],
  ['range', 'disable-date'],
  ['clock-range', 'replace'],
  ['clock-range', 'unmount-calendar'],
  ['clock-range', 'disable-time'],
  ['date', 'replace'],
  ['date', 'accept'],
  ['date', 'unmount-calendar'],
  ['date', 'unmount-change'],
  ['date', 'replace-and-unmount'],
  ['clock', 'replace'],
  ['clock', 'unmount-calendar'],
  ['clock', 'disable-time'],
  ['multiple', 'replace'],
  ['multiple', 'unmount-calendar'],
  ['multiple-clock', 'replace']
];
const currentTimeProfiles = [
  ['date-plain', 'replace'],
  ['date-plain', 'reject'],
  ['date-plain', 'disable-date'],
  ['date-plain', 'unmount-calendar'],
  ['date', 'accept'],
  ['date', 'unmount-change'],
  ['date', 'replace-and-unmount'],
  ['date-time', 'replace'],
  ['date-time', 'reject'],
  ['date-time', 'unmount-calendar'],
  ['date-time', 'disable-time'],
  ['clock', 'replace'],
  ['clock', 'reject'],
  ['clock', 'unmount-calendar'],
  ['clock', 'replace-and-unmount'],
  ['clock', 'disable-time'],
  ['family-clock', 'replace'],
  ['range', 'replace'],
  ['range', 'replace-final'],
  ['range', 'accept-final'],
  ['range', 'unmount-calendar-first'],
  ['range', 'unmount-calendar-final'],
  ['range', 'unmount-change'],
  ['date-time-range', 'replace-final'],
  ['date-time-range', 'unmount-calendar-final'],
  ['clock-range', 'replace'],
  ['clock-range', 'replace-final'],
  ['clock-range', 'unmount-calendar-final'],
  ['clock-range', 'disable-time-final']
];

/** Mounts one picker with an owner that can update between draft and submission. */
async function mount(page, scripts, profile) {
  await page.setContent('<main id="root"></main><output id="preset-owner-events" hidden></output>');
  for (const content of scripts) {
    await page.addScriptTag({ content });
  }

  const actualVersion = await page.evaluate(({ profile: [kind, reaction], currentTime }) => {
    const { React, ReactDOM, dayjs, antd } = window;
    const h = React.createElement;
    const range = kind.endsWith('range');
    const clock = kind.includes('clock');
    const familyClock = kind === 'family-clock';
    const datetime = kind.includes('date-time');
    const multiple = kind.startsWith('multiple');
    const acceptsValue = reaction.startsWith('accept');
    const controlsValue = acceptsValue || reaction === 'reject';
    const Picker = range
      ? clock ? antd.TimePicker.RangePicker : antd.DatePicker.RangePicker
      : clock && !familyClock ? antd.TimePicker : antd.DatePicker;
    const first = dayjs(currentTime && range ? '2024-06-19T08:09:10' : '2024-06-11T08:09:10');
    const last = dayjs(currentTime ? '2024-06-19T18:19:20' : '2024-06-13T18:19:20');
    const candidate = dayjs('2024-06-22T11:24:35');
    const candidateEnd = dayjs('2024-06-26T22:44:55');
    const actionValue = currentTime ? dayjs('2024-06-19T12:34:56.789') : candidate;
    const initial = range ? [first, last] : multiple ? [first] : first;
    const selected = range ? [reaction === 'require-start' ? null : candidate, candidateEnd]
      : candidate;
    const originalFormat = clock ? 'HH:mm:ss' : datetime ? 'YYYY-MM-DD HH:mm:ss' : 'YYYY-MM-DD';
    const revisedFormat = clock ? 'HH-mm-ss' : datetime ? 'YYYY/MM/DD HH-mm-ss' : 'YYYY/MM/DD';
    const log = document.getElementById('preset-owner-events');
    const events = [];

    /** Preserves full date and time values even when the editor displays fewer units. */
    function recordValue(value) {
      if (Array.isArray(value)) return value.map(recordValue);
      return dayjs.isDayjs(value)
        ? value.format(currentTime ? 'YYYY-MM-DD HH:mm:ss.SSS' : 'YYYY-MM-DD HH:mm:ss') : null;
    }

    /** Keeps the ledger available when a callback removes the picker. */
    function record(event) {
      events.push(event);
      log.textContent = JSON.stringify(events);
    }

    /** Supplies the props and callbacks from each committed owner revision. */
    function Owner() {
      const [revision, setRevision] = React.useState(0);
      const [mounted, setMounted] = React.useState(true);
      const [value, setValue] = React.useState(initial);
      if (!mounted) return null;

      /** Commits an owner update before returning to the old preset handler. */
      function update(next, remove = false) {
        ReactDOM.flushSync(() => {
          if (acceptsValue) setValue(next);
          setRevision(1);
          if (remove) setMounted(false);
        });
      }

      const replacedFormat = revision && reaction.startsWith('replace');
      return h(antd.ConfigProvider, { theme: { token: { motion: false } } },
        h('section', { id: 'preset-owner-host' }, h(Picker, {
          defaultOpen: true,
          needConfirm: kind !== 'date-plain',
          ...(currentTime ? { showNow: true } : {}),
          ...(familyClock ? { picker: 'time' } : {}),
          ...(datetime ? { showTime: true } : {}),
          ...(controlsValue ? { value } : { defaultValue: initial }),
          ...(multiple ? { multiple: true } : {}),
          format: replacedFormat ? revisedFormat : originalFormat,
          ...(reaction === 'require-start' ? { allowEmpty: [revision === 0, false] } : {}),
          ...(reaction === 'disable-date' && revision ? {
            disabledDate: date => date.isSame(actionValue, 'day')
          } : {}),
          ...(reaction.startsWith('disable-time') && revision ? {
            disabledTime: () => ({ disabledHours: () => [actionValue.hour()] })
          } : {}),
          presets: [{ label: 'Chosen preset', value: selected }],
          onCalendarChange(next, text, info) {
            const part = info?.range ?? null;
            record(['calendar', revision, recordValue(next), text, part]);
            const canUpdate = !reaction.endsWith('-final') || part === 'end';
            if (!revision && reaction !== 'unmount-change' && canUpdate) {
              update(next, reaction.startsWith('unmount-calendar'));
            }
          },
          onChange(next, text) {
            record(['change', revision, recordValue(next), text]);
            if (reaction === 'unmount-change' || reaction === 'replace-and-unmount') {
              update(next, true);
            }
          },
          onOpenChange(open) { record(['open', revision, open]); },
          onOk(next) { record(['ok', revision, recordValue(next)]); }
        })));
    }

    const root = ReactDOM.createRoot(document.getElementById('root'));
    ReactDOM.flushSync(() => root.render(h(Owner)));
    return antd.version;
  }, { profile, currentTime });
  assert.equal(actualVersion, version);
}

/** Replays each profile in a separate browser context with the pinned assets. */
async function capture(browser, scripts) {
  const samples = [];
  for (const profile of currentTime ? currentTimeProfiles : presetProfiles) {
    const page = await browser.newPage({ locale, timezoneId: timeZone, viewport });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['error', 'warning'].includes(message.type())) errors.push(message.text());
    });

    try {
      await page.clock.setFixedTime(fixedTime);
      await mount(page, scripts, profile);
      if (currentTime) {
        const count = profile[0].endsWith('range') && profile[1] !== 'unmount-calendar-first'
          ? 2 : 1;
        const frames = await chooseOwnerCurrentTime(page, count);
        samples.push({ profile, count, frames, errors });
      }
      else {
        await chooseOwnerPreset(page);
        samples.push({ profile, ...await readPresetOwner(page) });
        assert.deepEqual(errors, [], profile.join(' / '));
      }
    }
    finally {
      await page.close();
    }
  }
  return samples;
}

const output = process.argv[2];
assert.ok(output, 'Pass the reference output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });

try {
  const samples = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), samples);
  const reference = {
    ...antDesignReactReference, rcPicker: '1.12.2', viewport, time: fixedTime.toISOString(),
    browser: browser.version(), repeat: 2
  };
  writeFileSync(output, JSON.stringify({ reference, samples }, null, 2) + '\n');
}
finally {
  await browser.close();
}
