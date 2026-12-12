// Captures how the original pickers display and validate invalid adapter values.
import { strict as assert } from 'node:assert';
import { readFileSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { runInContext } from 'node:vm';
import { chromium } from '@playwright/test';
import {
  antDesignReactReference, createAntDesignReactServerContext, loadAntDesignReactScripts
} from './ant-design-react-source.mjs';
import {
  observeInvalidPickerValue, pickerInvalidValueProfiles
} from '../picker/picker-invalid-value-driver.ts';

const { locale, timeZone, version } = antDesignReactReference;
const viewport = { width: 1000, height: 700 };
const time = new Date('2024-06-19T12:34:56Z');
const invalidDateWarning = 'Warning: Invalidate date pass to `value` or `defaultValue`.';
const adapterPath = new URL('opaque-picker-date-adapter.ts', import.meta.url);
const adapterSource = stripTypeScriptTypes(readFileSync(adapterPath, 'utf8'));

/** Mounts the official picker with one adapter, value, and confirmation policy. */
async function mount(page, scripts, profile) {
  await page.setContent('<main id="root"></main><output id="invalid-picker-events" hidden>[]</output>');
  for (const content of scripts) await page.addScriptTag({ content });
  if (profile.generated) {
    await page.addScriptTag({
      type: 'module', content: adapterSource + '\nwindow.invalidPickerAdapter = { opaqueDate, opaquePickerAdapter };'
    });
    await page.waitForFunction(() => window.invalidPickerAdapter !== undefined);
  }

  const actualVersion = await page.evaluate(profile => {
    const { React, ReactDOM, antd, dayjs, invalidPickerAdapter } = window;
    const h = React.createElement;
    const adapter = invalidPickerAdapter?.opaquePickerAdapter;
    const family = profile.generated ? antd.DatePicker.generatePicker(adapter)
      : profile.clock ? antd.TimePicker : antd.DatePicker;
    const Picker = profile.range ? family.RangePicker : family;
    const first = profile.generated ? invalidPickerAdapter.opaqueDate('2024-06-12T08:00:00Z')
      : dayjs('2024-06-12T08:00:00');
    const last = profile.generated ? invalidPickerAdapter.opaqueDate('2024-06-25T16:00:00Z')
      : dayjs('2024-06-25T16:00:00');
    const invalid = profile.generated ? invalidPickerAdapter.opaqueDate('invalid') : dayjs(NaN);
    const validPair = adapter ? [adapter.addDate(first, 2), adapter.addDate(last, 1)]
      : [first.add(2, 'day'), last.add(1, 'day')];
    const pair = [
      profile.invalid === 'start' ? invalid : validPair[0],
      profile.emptyEnd ? null : profile.invalid === 'end' ? invalid : validPair[1]
    ];
    const target = profile.range ? pair : pair[0];
    const initial = profile.range || profile.multiple ? [first, last] : first;
    const root = ReactDOM.createRoot(document.getElementById('root'));
    const log = document.getElementById('invalid-picker-events');
    const events = [];

    /** Serializes full values independently of the configured display text. */
    function recordValue(value) {
      if (Array.isArray(value)) return value.map(recordValue);
      if (value == null) return null;
      if (adapter) return adapter.isValidate(value)
        ? adapter.locale.format('en_US', value, 'YYYY-MM-DD HH:mm:ss') : 'invalid';
      return value.isValid() ? value.format('YYYY-MM-DD HH:mm:ss') : 'invalid';
    }

    /** Keeps the event ledger available even if the preset removes the picker. */
    function record(event) {
      events.push(event);
      log.textContent = JSON.stringify(events);
    }

    /** Records an application validation call for an invalid candidate. */
    function disabledDate(value) {
      if (recordValue(value) === 'invalid') {
        log.dataset.invalidConstraints = String(Number(log.dataset.invalidConstraints ?? 0) + 1);
      }
      const excluded = validPair[profile.range ? 1 : 0];
      return Boolean(profile.excludeCandidate && !adapter && value.isSame(excluded));
    }

    /** Makes formatter calls for invalid dates visible in the displayed value and events. */
    function format(value) {
      if (adapter) return adapter.isValidate(value)
        ? adapter.locale.format('en_US', value, 'YYYY-MM-DD') : 'Unavailable';
      return value.isValid() ? value.format('YYYY-MM-DD')
        : profile.customFormat === 'empty' ? '' : 'Unavailable';
    }

    /** Supplies either a controlled replacement or a preset for the same invalid value. */
    function Owner() {
      const [mounted, setMounted] = React.useState(true);
      const [value, setValue] = React.useState(initial);
      const preset = profile.emptyEnd ? () => target : target;

      return h(antd.ConfigProvider, { theme: { token: { motion: false } } },
        profile.replaceValue ? h('button', { onClick: () => setValue(target) }, 'Replace value') : null,
        mounted ? h('section', { id: 'invalid-picker-host' }, h(Picker, {
          defaultValue: initial,
          ...(profile.replaceValue ? { value } : {}),
          ...(profile.unpinned ? {} : { defaultPickerValue: profile.range ? [first, last] : first }),
          defaultOpen: !profile.replaceValue,
          needConfirm: true,
          inputReadOnly: profile.readOnly,
          ...(profile.range ? { order: false } : {}),
          ...(profile.multiple ? { multiple: true } : {}),
          ...(profile.picker ? { picker: profile.picker } : {}),
          ...(profile.datetime ? { showTime: true } : {}),
          ...(profile.customFormat || profile.generated ? { format } : {}),
          ...(profile.emptyEnd ? { allowEmpty: [false, true] } : {}),
          ...(profile.disabledStart ? { disabled: [true, false] } : {}),
          presets: [
            { label: 'Use preset', value: preset },
            { label: 'Use valid preset', value: profile.range ? validPair : validPair[0] }
          ],
          disabledDate,
          onCalendarChange(next, text, info) {
            record(['calendar', recordValue(next), text, info?.range ?? null]);
            if (profile.unmount) ReactDOM.flushSync(() => setMounted(false));
          },
          onChange: (next, text) => record(['change', recordValue(next), text]),
          onOpenChange: open => record(['open', open])
        })) : null
      );
    }

    ReactDOM.flushSync(() => root.render(h(Owner)));
    return antd.version;
  }, profile);
  assert.equal(actualVersion, version);
}

/** Repeats every action in a fresh context with the pinned React and Ant Design scripts. */
async function capture(browser, scripts) {
  const cases = [];
  for (const profile of pickerInvalidValueProfiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId: timeZone });
    const errors = [];
    const warnings = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      const level = message.type();
      const content = message.text();
      if (content === invalidDateWarning) warnings.push({ level, content });
      else if (level === 'error' || level === 'warning') errors.push({ level, content });
    });
    try {
      await page.clock.setFixedTime(time);
      await mount(page, scripts, profile);
      const frames = await observeInvalidPickerValue(page, profile);
      assert.deepEqual(errors, [], profile.id);
      cases.push({ id: profile.id, frames, warnings });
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

/** Measures controlled invalid values on the server before any picker events can occur. */
function captureServer() {
  const context = createAntDesignReactServerContext();
  const fields = runInContext(String.raw`JSON.stringify((() => {
    const invalid = dayjs(NaN);
    const render = (Picker, props) => ReactDOMServer.renderToString(React.createElement(Picker, props));
    const range = render(antd.DatePicker.RangePicker, {
      value: [null, invalid], allowEmpty: true, inputReadOnly: true
    });
    const single = render(antd.DatePicker, { value: invalid, format: () => '' });
    const invalidEditors = html => (html.match(/<input\b[^>]*>/g) ?? [])
      .map(field => field.includes('aria-invalid="true"'));

    return {
      serverFields: [...range.matchAll(/<input[^>]* value="([^"]*)"/g)].map(match => match[1]),
      serverInvalid: { single: invalidEditors(single), range: invalidEditors(range) }
    };
  })())`, context);
  return JSON.parse(fields);
}

const output = process.argv[2];
assert.ok(output, 'Pass the reference output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const cases = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), cases);
  const server = captureServer();
  assert.deepEqual(captureServer(), server);
  const reference = {
    ...antDesignReactReference, rcPicker: '1.12.2', viewport, time: time.toISOString(),
    browser: browser.version(), repeat: 2
  };
  writeFileSync(output, JSON.stringify({ reference, cases, ...server }, null, 2) + '\n');
}
finally {
  await browser.close();
}
