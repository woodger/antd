// Records draft, focus and validation timing when a picker is disabled on the pinned React release.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  observePickerDisabledFocus, pickerDisabledFocusNow, pickerDisabledFocusProfiles, pickerDisabledFocusSettings
} from '../picker/picker-disabled-focus-driver.ts';

const viewport = { width: 1024, height: 720 };
const { locale, timeZone } = antDesignReactReference;

/** Mounts the official picker with a stable controlled value and a live disabled prop. */
function mountPicker({ profile, settings }) {
  const { React, ReactDOM, antd, dayjs } = window;
  const { createElement: h, useState } = React;
  const { range, standalone, clock, datetime, start, end, open, format, disabledEndpoint } = settings;
  const family = standalone ? antd.TimePicker : antd.DatePicker;
  const Picker = range ? family.RangePicker : family;
  const id = range ? { start: 'disable-start', end: 'disable-end' } : 'disable-start';
  const initial = range ? [dayjs(start), dayjs(end)] : dayjs(start);
  const events = [];

  /** Captures timestamps even when the picker only displays a date or a time. */
  function encode(value) {
    const pattern = 'YYYY-MM-DDTHH:mm:ss.SSS';
    return Array.isArray(value)
      ? value.map(item => item?.format(pattern) ?? null)
      : value?.format(pattern) ?? null;
  }

  /** Records blur validation without rejecting the field value. */
  function validateBlur(_, value) {
    events.push(['validate', encode(value)]);
    return Promise.resolve();
  }

  /** Updates disabled synchronously while the original input still owns focus. */
  function Owner() {
    const [disabled, setDisabled] = useState(false);
    const [value, setValue] = useState(initial);
    const localDisabled = disabledEndpoint === null
      ? disabled : [disabled && disabledEndpoint === 0, disabled && disabledEndpoint === 1];
    window.setPickerEditorDisabled = next => ReactDOM.flushSync(() => setDisabled(next));
    window.readPickerDisabledValue = () => encode(value);
    window.takePickerDisabledEvents = () => events.splice(0);

    const control = h(Picker, {
      ...(standalone ? {} : { picker: clock ? 'time' : 'date', showTime: datetime }),
      id, format, value, open, defaultOpen: open === undefined,
      className: 'disable-picker',
      disabled: profile.provider ? undefined : localDisabled,
      needConfirm: profile.confirm ?? false,
      preserveInvalidOnBlur: profile.preserve,
      components: profile.textarea ? { input: 'textarea' } : undefined,
      disabledDate: profile.forbidden ? date => date.date() === 16 : undefined,
      onFocus: (_, info) => events.push(['focus', info?.range ?? null]),
      onBlur: (_, info) => events.push(['blur', info?.range ?? null]),
      onOpenChange: next => events.push(['open', next]),
      onCalendarChange: (next, text, info) => events.push(['calendar', encode(next), text, info?.range ?? null]),
      onChange: (next, text) => {
        events.push(['change', encode(next), text]);
        if (!profile.reject) setValue(next);
      }
    });
    const body = profile.form ? h(antd.Form, { initialValues: { choice: initial } },
      h(antd.Form.Item, { name: 'choice', validateTrigger: 'onBlur', rules: [{ validator: validateBlur }] },
        control)) : control;
    return h(antd.ConfigProvider, {
      theme: { token: { motion: false } }, componentDisabled: profile.provider ? disabled : undefined
    }, body, h('button', { id: 'disable-outside', type: 'button' }, 'Outside picker'));
  }

  ReactDOM.flushSync(() => ReactDOM.createRoot(document.getElementById('root')).render(h(Owner)));
  return antd.version;
}

/** Opens a separate browser document for each profile and rejects unexpected diagnostics. */
async function capture(browser, scripts) {
  const cases = {};
  const now = new Date(pickerDisabledFocusNow);
  for (const profile of pickerDisabledFocusProfiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId: timeZone, reducedMotion: 'reduce' });
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (message.type() === 'error' || message.type() === 'warning') errors.push(message.text());
    });
    try {
      await page.clock.setFixedTime(now);
      await page.setContent('<!doctype html><div id="root"></div>');
      for (const content of scripts) await page.addScriptTag({ content });

      const settings = pickerDisabledFocusSettings(profile);
      const version = await page.evaluate(mountPicker, { profile, settings });
      assert.equal(version, antDesignReactReference.version);
      cases[profile.id] = await observePickerDisabledFocus(page, profile);
      assert.deepEqual(errors, [], profile.id);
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
    ...antDesignReactReference, viewport, time: pickerDisabledFocusNow, browser: browser.version(), repeat: 2
  };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
