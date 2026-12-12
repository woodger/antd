// Records panel ownership and draft settlement in the published React pickers.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  observePickerOpenOwnership, pickerOpenOwnershipNow, pickerOpenOwnershipOptions,
  pickerOpenOwnershipPresets, pickerOpenOwnershipProfiles
} from '../picker/picker-open-ownership-driver.ts';

const { version, timeZone } = antDesignReactReference;
const locale = 'en-US';
const viewport = { width: 1000, height: 800 };

/** Uses the pinned runtime with one stable picker and the same actions as the Svelte fixture. */
async function mount(page, scripts, profile) {
  const time = new Date(pickerOpenOwnershipNow);
  await page.clock.setFixedTime(time);
  await page.setContent(`<!doctype html><section id="picker-open-ownership">
    <button type="button" data-open-owner="release">Release open</button>
    <button type="button" data-open-owner="close">Control as closed</button>
    ${profile.closeRequest?.action === 'outside'
        ? '<button type="button" data-open-owner="freeze-preview">Disable preview updates</button>'
        : ''}
    <button id="picker-open-outside" type="button">Outside picker</button>
    <div id="picker-open-editor"></div><output id="picker-open-events">[]</output>
  </section>`);
  for (const content of scripts) await page.addScriptTag({ content });

  const actual = await page.evaluate(({ profile, options, presetValues }) => {
    const { React, ReactDOM, antd, dayjs } = window;
    const range = profile.selection === 'range';
    const multiple = profile.selection === 'multiple';
    const family = profile.standalone ? antd.TimePicker : antd.DatePicker;
    const Picker = range ? family.RangePicker : family;
    const root = ReactDOM.createRoot(document.getElementById('picker-open-editor'));
    const ledger = document.getElementById('picker-open-events');
    const events = [];
    const { initial, open: initialOpen, ...shared } = options;
    const dates = initial.map(text => dayjs(text));
    const presetDates = presetValues.map(pair => pair.map(text => dayjs(text)));
    let previewValue = 'hover';
    let presetReads = 0;
    const calendar = profile.standalone ? {} : {
      picker: profile.mode === 'time' ? 'time' : 'date',
      showTime: profile.mode === 'datetime' || undefined
    };

    /** Records callback arguments as the React owner receives them. */
    function record(kind, args) {
      events.push([kind, ...args]);
      ledger.textContent = JSON.stringify(events);
    }

    /** Returns a fresh value when a hovered preset is selected. */
    function readPreset() {
      const pair = presetDates[presetReads % presetDates.length];
      presetReads++;
      record('preset', [pair]);
      return range ? pair : pair[0];
    }

    const presets = [{ label: 'Ownership preset', value: readPreset }];

    /** Updates the visibility prop on the mounted picker. */
    function render(open) {
      ReactDOM.flushSync(() => root.render(React.createElement(antd.ConfigProvider, {
        theme: { token: { motion: false } }
      }, React.createElement(Picker, {
        ...shared, ...calendar, open,
        ...(profile.closeRequest ? { previewValue } : {}),
        ...(profile.closeRequest?.preview === 'preset' ? { presets } : {}),
        multiple: multiple || undefined,
        defaultValue: range || multiple ? dates : dates[0],
        onOpenChange: next => {
          record('open', [next]);
          if (!next && profile.transition === 'callback' && open !== undefined) render(undefined);
        },
        onCalendarChange: (...args) => record('calendar', args),
        onChange: (...args) => record('change', args)
      }))));
    }

    document.querySelector('[data-open-owner="release"]').addEventListener('click', () => render(undefined));
    document.querySelector('[data-open-owner="close"]').addEventListener('click', () => render(false));
    document.querySelector('[data-open-owner="freeze-preview"]')?.addEventListener('click', () => {
      previewValue = false;
      render(true);
    });
    render(initialOpen);
    return antd.version;
  }, { profile, options: pickerOpenOwnershipOptions(profile), presetValues: pickerOpenOwnershipPresets });
  assert.equal(actual, version);
}

/** Captures each ownership history in a fresh document. */
async function capture(browser, scripts) {
  const cases = {};
  for (const profile of pickerOpenOwnershipProfiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId: timeZone });
    page.setDefaultTimeout(6000);
    const diagnostics = [];
    page.on('pageerror', error => diagnostics.push(error.message));
    page.on('console', message => {
      if (message.type() === 'error' || message.type() === 'warning') diagnostics.push(message.text());
    });
    try {
      await mount(page, scripts, profile);
      cases[profile.id] = await observePickerOpenOwnership(page, profile);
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
