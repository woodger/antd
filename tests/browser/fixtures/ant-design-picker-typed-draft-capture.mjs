// Measures typed calendar drafts and dismissal in the pinned React pickers.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import { observePickerTypedDraft, pickerTypedDraftProfiles } from '../picker/picker-typed-draft-driver.ts';

const { version, locale, timeZone } = antDesignReactReference;
const viewport = { width: 1000, height: 700 };
const time = new Date('2024-06-19T12:34:56Z');

/** Mounts the original scalar or range picker with an identity-sensitive constraint. */
async function mount(page, scripts, profile) {
  await page.setContent('<main id="root"></main><output id="typed-draft-events" hidden>[]</output>');
  for (const content of scripts) await page.addScriptTag({ content });

  const actualVersion = await page.evaluate(profile => {
    const { React, ReactDOM, antd, dayjs } = window;
    const h = React.createElement;
    const range = profile.editor !== 'single';
    const start = dayjs('2024-01-31T16:37:59.456');
    const end = dayjs('2024-11-20T09:12:34.567');
    const value = range ? [start, end] : start;
    const Picker = range ? antd.DatePicker.RangePicker : antd.DatePicker;
    const root = ReactDOM.createRoot(document.getElementById('root'));
    const output = document.getElementById('typed-draft-events');
    const events = [];

    /** Preserves hidden time and identity in the captured calendar value. */
    function recordValue(date) {
      if (Array.isArray(date)) return date.map(recordValue);
      return date && {
        text: date.format('YYYY-MM-DD HH:mm:ss.SSS'),
        originalStart: date === start,
        originalEnd: date === end
      };
    }

    /** Exposes callbacks after the browser has applied focus and deferred close. */
    function record(event) {
      events.push(event);
      output.textContent = JSON.stringify(events);
    }

    const props = {
      picker: profile.picker, needConfirm: profile.confirm, value, defaultPickerValue: value,
      id: range ? { start: 'typed-draft-start', end: 'typed-draft-end' } : 'typed-draft-start',
      disabledDate: date => date !== start && (!range || date !== end),
      onCalendarChange: (next, text, info) => record(['calendar', recordValue(next), text, info]),
      onChange: (next, text) => record(['change', recordValue(next), text]),
      onOpenChange: open => record(['open', open])
    };

    ReactDOM.flushSync(() => root.render(h(antd.ConfigProvider, { theme: { token: { motion: false } } },
      h('div', { id: 'typed-draft-host' }, h(Picker, props)),
      h('button', {
        id: 'typed-draft-outside', type: 'button',
        style: {
          position: 'fixed',
          top: 12,
          right: 12
        }
      }, 'Outside picker'))));
    return antd.version;
  }, profile);
  assert.equal(actualVersion, version);
}

/** Collects all profiles in fresh pages, rejecting unexpected browser diagnostics. */
async function capture(browser, scripts) {
  const cases = [];
  for (const profile of pickerTypedDraftProfiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId: timeZone });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (message.type() === 'error' || message.type() === 'warning') errors.push(message.text());
    });
    try {
      await page.clock.setFixedTime(time);
      await mount(page, scripts, profile);
      const result = await observePickerTypedDraft(page, profile);
      assert.deepEqual(errors, [], profile.id);
      cases.push({ id: profile.id, ...result });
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
