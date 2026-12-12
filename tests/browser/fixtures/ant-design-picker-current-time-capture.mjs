// Records the current-time footer against the published DatePicker and TimePicker.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  observePickerCurrentTime, pickerCurrentTimeClock, pickerCurrentTimeDefaults,
  pickerCurrentTimeFormats, pickerCurrentTimeNow, pickerCurrentTimeProfiles,
  pickerCurrentTimeRestrictions
} from '../picker/picker-current-time-driver.ts';

const { version, timeZone } = antDesignReactReference;
const locale = 'en-US';
const viewport = { width: 1000, height: 800 };

/** Mounts the official picker with the same field and panel restrictions as the Svelte fixture. */
async function mount(page, scripts, profile) {
  const time = new Date(pickerCurrentTimeNow);
  await page.clock.setFixedTime(time);
  await page.setContent('<!doctype html><section id="picker-current-time"><div></div><output>[]</output></section>');
  for (const content of scripts) await page.addScriptTag({ content });
  await page.addScriptTag({ content: `window.currentTimeRestrictions = ${pickerCurrentTimeRestrictions};` });

  const actual = await page.evaluate(({ profile, settings, initial, format }) => {
    const { React, ReactDOM, antd, dayjs, currentTimeRestrictions } = window;
    const family = profile.standalone ? antd.TimePicker : antd.DatePicker;
    const Picker = profile.range ? family.RangePicker : family;
    const dates = initial.map(text => dayjs(text));
    const fixture = document.getElementById('picker-current-time');
    const root = ReactDOM.createRoot(fixture.querySelector('div'));
    const ledger = fixture.querySelector('output');
    const events = [];
    const disabledTime = profile.restrictions === 'nested'
      ? () => ({ disabledHours: () => [11, 12] }) : currentTimeRestrictions;
    const showTime = profile.mode === 'date' ? undefined : {
      ...settings,
      ...(profile.restrictions !== 'top' ? {
        disabledTime: profile.restrictions === 'nested' ? currentTimeRestrictions : undefined
      } : {})
    };
    const clock = profile.standalone ? settings : {
      picker: profile.mode === 'time' ? 'time' : 'date', showTime
    };

    /** Stores the public payload with the complete date and fractional seconds. */
    function record(kind, args) {
      events.push([kind, ...args]);
      ledger.textContent = JSON.stringify(events);
    }

    ReactDOM.flushSync(() => root.render(React.createElement(antd.ConfigProvider, {
      theme: { token: { motion: false } }
    }, React.createElement(Picker, {
      ...clock, showNow: true, format, disabledTime,
      defaultValue: profile.range ? dates : dates[0],
      onCalendarChange: (...args) => record('calendar', args),
      onChange: (...args) => record('change', args),
      onOk: (...args) => record('ok', args),
      onOpenChange: (...args) => record('open', args)
    }))));
    return antd.version;
  }, { profile, settings: pickerCurrentTimeClock, initial: pickerCurrentTimeDefaults,
    format: pickerCurrentTimeFormats[profile.mode] });
  assert.equal(actual, version);
}

/** Compares current-time selections in fresh documents with no browser diagnostics. */
async function capture(browser, scripts) {
  const cases = {};
  for (const profile of pickerCurrentTimeProfiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId: timeZone });
    page.setDefaultTimeout(6000);
    const diagnostics = [];
    page.on('pageerror', error => diagnostics.push(error.message));
    page.on('console', message => {
      if (message.type() === 'error' || message.type() === 'warning') diagnostics.push(message.text());
    });
    try {
      await mount(page, scripts, profile);
      cases[profile.id] = await observePickerCurrentTime(page, profile);
      assert.deepEqual(diagnostics, []);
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
  const reference = { ...antDesignReactReference, locale, viewport, browser: browser.version(), repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
