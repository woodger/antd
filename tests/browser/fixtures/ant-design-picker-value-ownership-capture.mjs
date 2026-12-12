// Records controlled value release and subsequent selection in the published React pickers.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  observePickerValueOwnership, pickerValueOwnershipDates, pickerValueOwnershipFormats,
  pickerValueOwnershipNow, pickerValueOwnershipProfiles
} from '../picker/picker-value-ownership-driver.ts';

const { version, timeZone } = antDesignReactReference;
const locale = 'en-US';
const viewport = { width: 1000, height: 800 };

/** Mounts the same values and owner controls around the official components. */
async function mount(page, scripts, profile) {
  const fixedTime = new Date(pickerValueOwnershipNow);
  await page.clock.setFixedTime(fixedTime);
  await page.setContent(`<!doctype html><section id="picker-value-ownership">
    <button type="button" data-value-owner="local">Release value</button>
    <button type="button" data-value-owner="empty">Control with null</button>
    <div id="picker-value-editor"></div><output id="picker-value-events">[]</output>
  </section>`);
  for (const content of scripts) await page.addScriptTag({ content });

  const actual = await page.evaluate(({ profile, dates, format }) => {
    const { React, ReactDOM, antd, dayjs } = window;
    const range = profile.selection === 'range';
    let multiple = profile.selection === 'multiple';
    const family = profile.standalone ? antd.TimePicker : antd.DatePicker;
    const Picker = range ? family.RangePicker : family;
    const target = document.getElementById('picker-value-editor');
    const root = ReactDOM.createRoot(target);
    const ledger = document.getElementById('picker-value-events');
    const events = [];
    /** Parses the shared literals with the pinned Day.js used by React. */
    const parse = values => values.map(text => dayjs(text));
    const initial = parse(dates.controlled);
    const defaults = parse(dates.default);
    const first = parse(dates.first);
    const second = parse(dates.second);
    const calendar = profile.standalone ? {} : {
      picker: profile.mode === 'time' ? 'time' : 'date',
      showTime: profile.mode === 'datetime' || undefined
    };

    /** Stores the public callback arguments in the order in which they occur. */
    function record(kind, args) {
      events.push([kind, ...args]);
      ledger.textContent = JSON.stringify(events);
    }

    /** Reuses the same picker instance and changes only its controlled value. */
    function render(value) {
      ReactDOM.flushSync(() => root.render(React.createElement(antd.ConfigProvider, {
        theme: { token: { motion: false } }
      }, React.createElement(Picker, {
        ...calendar,
        value, format, showNow: false,
        multiple: multiple || undefined,
        defaultValue: range || multiple ? defaults : defaults[0],
        presets: [
          { label: 'First choice', value: range ? first : first[0] },
          { label: 'Second choice', value: range ? second : second[0] }
        ],
        onCalendarChange: (...args) => record('calendar', args),
        onChange: (...args) => record('change', args)
      }))));
    }

    let switched = false;
    document.querySelector('[data-value-owner="local"]').addEventListener('click', () => {
      if (!switched && profile.switchSelection) {
        multiple = !multiple;
        switched = true;
      }
      render(undefined);
    });
    document.querySelector('[data-value-owner="empty"]').addEventListener('click', () => render(null));
    render(range || multiple ? initial : initial[0]);
    return antd.version;
  }, { profile, dates: pickerValueOwnershipDates, format: pickerValueOwnershipFormats[profile.mode] });
  assert.equal(actual, version);
}

/** Measures each editor in its own page with the pinned runtime. */
async function capture(browser, scripts) {
  const cases = {};
  for (const profile of pickerValueOwnershipProfiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId: timeZone });
    page.setDefaultTimeout(6000);
    const diagnostics = [];
    page.on('pageerror', error => diagnostics.push(error.message));
    page.on('console', message => {
      if (message.type() === 'error' || message.type() === 'warning') diagnostics.push(message.text());
    });
    try {
      await mount(page, scripts, profile);
      cases[profile.id] = await observePickerValueOwnership(page);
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
