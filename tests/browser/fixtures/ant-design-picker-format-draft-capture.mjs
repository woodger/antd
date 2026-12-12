// Compares manual input formats against the pinned Ant Design React editors.
import { strict as assert } from 'node:assert';
import { readFileSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  observePickerFormatDraft, pickerFormatDraftProfiles, pickerFormatInitial,
  pickerFormatProbeAdapter, pickerFormatReplacement
} from '../picker/picker-format-draft-driver.ts';

const { version, locale, timeZone } = antDesignReactReference;
const viewport = { width: 1000, height: 700 };
const time = new Date('2024-06-19T12:34:56Z');
const opaqueSource = stripTypeScriptTypes(readFileSync(
  new URL('opaque-picker-date-adapter.ts', import.meta.url), 'utf8'
));

/** Mounts a fresh React picker with a resolved input format and one owner action. */
async function mount(page, scripts, profile) {
  await page.setContent('<main id="root"></main>'
    + '<output id="format-draft-events" hidden>[]</output>'
    + '<output id="format-draft-attempts" hidden>[]</output>');
  for (const content of scripts) await page.addScriptTag({ content });

  if (profile.kind.startsWith('generated')) {
    await page.addScriptTag({ type: 'module', content: opaqueSource
      + `\nwindow.formatDraftAdapter = { opaqueDate, opaquePickerAdapter,
        probe: ${pickerFormatProbeAdapter.toString()} };` });
    await page.waitForFunction(() => window.formatDraftAdapter !== undefined);
  }

  const input = { profile, dates: pickerFormatInitial(profile), update: pickerFormatReplacement(profile) };
  const actualVersion = await page.evaluate(({ profile, dates, update }) => {
    const { React, ReactDOM, antd, dayjs, formatDraftAdapter } = window;
    const h = React.createElement;
    const clock = profile.kind === 'time' || profile.kind === 'time-range';
    const range = profile.kind.endsWith('range');
    const dayjsDates = dates.map(date => dayjs(date));
    const attempts = [];
    const attemptOutput = document.getElementById('format-draft-attempts');
    const output = document.getElementById('format-draft-events');
    const events = [];
    const adapter = formatDraftAdapter && formatDraftAdapter.probe(
      formatDraftAdapter.opaquePickerAdapter, formatDraftAdapter.opaqueDate, formats => {
        attempts.push(formats);
        attemptOutput.textContent = JSON.stringify(attempts);
      }
    );
    const family = adapter ? antd.DatePicker.generatePicker(adapter) : clock ? antd.TimePicker : antd.DatePicker;
    const Picker = range ? family.RangePicker : family;
    const initial = adapter ? dates.map(date => formatDraftAdapter.opaqueDate(date + 'Z')) : dayjsDates;

    /** Serializes the actual value, including units hidden by its display format. */
    function recordDate(date) {
      if (Array.isArray(date)) return date.map(recordDate);
      if (date == null) return null;
      if (!adapter) return date.toISOString();
      const value = new Date(date.stamp);
      return value.toISOString();
    }

    /** Publishes the callback ledger even when the owner removes the picker. */
    function record(event) {
      events.push(event);
      output.textContent = JSON.stringify(events);
    }

    /** Allows the calendar callback or opening request to change the mounted picker. */
    function Owner() {
      const [format, setFormat] = React.useState(profile.formats);
      const [value, setValue] = React.useState(initial);
      const [mounted, setMounted] = React.useState(true);
      const updated = React.useRef(false);

      function revise(boundary) {
        if (updated.current) return;

        const reaction = profile.reaction;
        const updateFormat = reaction === `format-on-${boundary}`;
        const updateValue = boundary === 'calendar' && reaction === 'value-on-calendar';
        const remove = boundary === 'calendar' && reaction === 'remove-on-calendar';
        if (!updateFormat && !updateValue && !remove) return;

        updated.current = true;
        ReactDOM.flushSync(() => {
          if (updateFormat) setFormat(update);
          if (updateValue) setValue([dayjs('2024-06-21T16:00:00'), initial[1]]);
          if (remove) setMounted(false);
        });
      }

      return h(antd.ConfigProvider, { theme: { token: { motion: false } } },
        mounted ? h('div', { id: 'format-draft-host' }, h(Picker, {
          id: range ? { start: 'format-draft-start', end: 'format-draft-end' } : 'format-draft-start',
          format,
          ...(profile.week ? { picker: 'week' } : {}),
          ...(profile.kind === 'date-time-mode' ? { picker: 'time' } : {}),
          ...(profile.kind.startsWith('datetime') ? { showTime: true } : {}),
          value: range ? value : value[0],
          defaultPickerValue: range ? initial : initial[0],
          defaultOpen: profile.reaction !== 'format-on-open',
          onCalendarChange(next, text, info) {
            record(['calendar', recordDate(next), text, info]);
            revise('calendar');
          },
          onChange(next, text) {
            record(['change', recordDate(next), text]);
            if (profile.submit && next) setValue([next, value[1]]);
          },
          onOpenChange(open) {
            record(['open', open]);
            if (open) revise('open');
          }
        })) : null,
        h('button', {
          id: 'format-draft-replace', type: 'button', onClick: () => setFormat(update)
        }, 'Update format'));
    }

    const root = ReactDOM.createRoot(document.getElementById('root'));
    ReactDOM.flushSync(() => root.render(h(Owner)));
    return antd.version;
  }, input);
  assert.equal(actualVersion, version);
}

/** Repeats the format cases against one verified set of React release scripts. */
async function capture(browser, scripts) {
  const cases = [];
  for (const profile of pickerFormatDraftProfiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId: timeZone });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (message.type() === 'error' || message.type() === 'warning') errors.push(message.text());
    });
    try {
      await page.clock.setFixedTime(time);
      await mount(page, scripts, profile);
      const observation = await observePickerFormatDraft(page, profile);
      assert.deepEqual(errors, [], profile.id);
      cases.push({ id: profile.id, ...observation });
    }
    catch (error) {
      throw new Error(profile.id, { cause: error });
    }
    finally {
      await page.close();
    }
  }
  return cases;
}

const output = process.argv[2];
assert.ok(output, 'Pass the reference output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const cases = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), cases);
  const reference = {
    ...antDesignReactReference, rcPicker: '1.12.2', viewport, time: time.toISOString(),
    browser: browser.version(), repeat: 2
  };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
