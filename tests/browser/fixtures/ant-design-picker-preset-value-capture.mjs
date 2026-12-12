// Captures observable preset evaluation and preview updates from the pinned Ant Design UMD.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  observePickerPresetValue, pickerPresetValueFormats, pickerPresetValueInitial, pickerPresetValueMonths,
  pickerPresetValueNow, pickerPresetValuePairs, pickerPresetValueProfiles
} from '../picker/picker-preset-value-driver.ts';

const { version, timeZone } = antDesignReactReference;
const locale = 'en-US';
const viewport = { width: 1000, height: 800 };

/** Sets up an owner that toggles preview without moving focus or the pointer. */
async function mount(page, scripts, profile) {
  const time = new Date(pickerPresetValueNow);
  await page.clock.setFixedTime(time);
  await page.setContent(`<!doctype html><section id="picker-preset-value">
    <div style="margin-bottom:24px"><button type="button">Toggle preview</button>
    ${profile.controlled ? '<button type="button" id="owner-close">Close panel</button>' : ''}</div>
    <div id="picker-mount"></div><output>[]</output></section>`);
  for (const content of scripts) {
    await page.addScriptTag({ content });
  }

  const actual = await page.evaluate(args => {
    'use strict';
    const { profile, initial, months, dates, format } = args;
    const { React, ReactDOM, antd, dayjs } = window;
    const family = profile.standalone ? antd.TimePicker : antd.DatePicker;
    const Picker = profile.single ? family : family.RangePicker;
    const initialDates = initial.map(value => dayjs(value));
    const fixture = document.getElementById('picker-preset-value');
    const root = ReactDOM.createRoot(fixture.querySelector('#picker-mount'));
    const ledger = fixture.querySelector('output');
    const events = [];
    let callCount = 0;
    let previewValue = profile.togglePreview ? 'hover' : false;

    /** Writes the complete public payload before the next operation. */
    function record(kind, args) {
      events.push([kind, ...args]);
      ledger.textContent = JSON.stringify(events);
    }

    /** Uses a distinct timestamp per read to distinguish hover from selection. */
    function value() {
      const next = profile.mode === 'month' ? months : dates[callCount % dates.length];
      const pair = next.map(text => dayjs(text));
      callCount++;
      record('preset', [callCount, this === undefined, pair]);
      return profile.single ? pair[0] : pair;
    }

    const presets = [{ label: 'Lazy window', value }];
    const callbacks = {
      onCalendarChange: (...args) => record('calendar', args),
      onChange: (...args) => record('change', args),
      onOk: (...args) => record('ok', args)
    };
    const settings = profile.standalone ? {} : {
      picker: profile.mode === 'datetime' ? 'date' : profile.mode,
      showTime: profile.mode === 'datetime'
    };

    /** Keeps the same picker and preset when the owner updates visibility or preview. */
    function Owner() {
      const [open, setOpen] = React.useState(false);
      React.useEffect(() => {
        const close = fixture.querySelector('#owner-close');
        const hide = () => setOpen(false);
        close?.addEventListener('click', hide);
        return () => close?.removeEventListener('click', hide);
      }, []);

      return React.createElement(antd.ConfigProvider, {
        theme: { token: { motion: false } }
      }, React.createElement(Picker, {
        ...settings, ...callbacks, format, needConfirm: true, presets, previewValue,
        ...(profile.controlled ? { open } : {}),
        defaultValue: profile.mode === 'month' ? undefined
          : profile.single ? initialDates[0] : initialDates,
        onOpenChange: next => {
          record('open', [next]);
          if (profile.controlled) setOpen(next);
        }
      }));
    }

    fixture.querySelector('button').addEventListener('click', () => {
      previewValue = previewValue === 'hover' ? false : 'hover';
      ReactDOM.flushSync(() => root.render(React.createElement(Owner)));
    });
    ReactDOM.flushSync(() => root.render(React.createElement(Owner)));
    return antd.version;
  }, { profile, initial: pickerPresetValueInitial, dates: pickerPresetValuePairs,
    months: pickerPresetValueMonths, format: pickerPresetValueFormats[profile.mode] });
  assert.equal(actual, version);
}

/** Records picker behavior in fresh documents and rejects browser errors and warnings. */
async function capture(browser, scripts) {
  const cases = {};
  for (const profile of pickerPresetValueProfiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId: timeZone });
    page.setDefaultTimeout(6000);
    const diagnostics = [];
    page.on('pageerror', error => diagnostics.push(error.message));
    page.on('console', message => {
      if (message.type() === 'error' || message.type() === 'warning') {
        diagnostics.push(message.text());
      }
    });
    try {
      await mount(page, scripts, profile);
      cases[profile.id] = await observePickerPresetValue(page, profile);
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
  const reference = {
    ...antDesignReactReference, locale, viewport, browser: browser.version(), repeat: 2
  };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
