// Records range editor transitions against the verified Ant Design React release.
import { strict as assert } from 'node:assert';
import { readFileSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  observePickerRangeEditor, pickerRangeEditorProfiles, rangeEditorDates, rangeEditorFormat,
  rangeEditorNow
} from '../picker/picker-range-editor-actions-driver.ts';

const { version, locale, timeZone } = antDesignReactReference;
const viewport = { width: 1000, height: 700 };
const time = new Date(rangeEditorNow);
const opaqueSource = stripTypeScriptTypes(readFileSync(
  new URL('opaque-picker-date-adapter.ts', import.meta.url), 'utf8'
));

/** Mounts one owner around the real range component and preserves its event ledger. */
async function mount(page, scripts, profile) {
  await page.setContent('<main id="root"></main><output id="range-edit-events" hidden>[]</output>');
  await page.addStyleTag({ content: `#range-edit-next {
    position: fixed;
    top: 24px;
    right: 24px;
  }` });
  for (const content of scripts) await page.addScriptTag({ content });

  if (profile.mode === 'generated') {
    await page.addScriptTag({ type: 'module', content: opaqueSource
      + '\nwindow.rangeEditAdapter = { opaqueDate, opaquePickerAdapter };' });
    await page.waitForFunction(() => window.rangeEditAdapter !== undefined);
  }

  const props = { profile, initial: rangeEditorDates(profile), format: rangeEditorFormat(profile) };
  const actualVersion = await page.evaluate(({ profile, initial, format }) => {
    const { React, ReactDOM, antd, dayjs, rangeEditAdapter } = window;
    const h = React.createElement;
    const date = rangeEditAdapter?.opaqueDate ?? dayjs;
    const initialValue = initial.map(value => value ? date(value) : null);
    const replacement = [date('2024-06-23T00:00:00Z'), date('2024-06-27T00:00:00Z')];
    const initialOpen = profile.visibility === undefined ? undefined : profile.visibility !== 'closed';
    const calendarPicker = rangeEditAdapter
      ? antd.DatePicker.generatePicker(rangeEditAdapter.opaquePickerAdapter).RangePicker
      : antd.DatePicker.RangePicker;
    const Picker = profile.mode === 'clock' ? antd.TimePicker.RangePicker : calendarPicker;
    const events = [];
    const output = document.getElementById('range-edit-events');

    /** Records all units that may be hidden by the field format. */
    function iso(value) {
      if (!value) return null;
      if (!rangeEditAdapter) return value.toISOString();

      const date = new Date(value.stamp);
      return date.toISOString();
    }

    /** Records the endpoint values without replacing an empty one. */
    function encode(pair) {
      return pair?.map(iso) ?? null;
    }

    /** Publishes observations even when the owner unmounts the range. */
    function record(...event) {
      events.push(event);
      output.textContent = JSON.stringify(events);
    }

    /** Applies the restriction with the most recent start passed by the picker. */
    function disabledDate(date, { from }) {
      const eligibleContext = profile.restricted === 'start' || iso(from)?.startsWith('2024-06-21');
      return Boolean(eligibleContext && iso(date)?.startsWith('2024-06-24'));
    }

    /** Applies a clock restriction only when the proposed start is already in the draft. */
    function disabledTime(_date, endpoint, { from }) {
      const restricted = endpoint === 'end' && from?.format('HH:mm') === '14:45';
      return restricted ? { disabledHours: () => [20] } : {};
    }

    /** Adapts the native textarea attributes without replacing the source ref. */
    const Textarea = React.forwardRef(({ type: _type, size: _size, ...props }, ref) =>
      h('textarea', { ...props, ref }));

    /** Supplies the controlled value and applies the requested owner response. */
    function Owner() {
      const [value, setValue] = React.useState(initialValue);
      const [open, setOpen] = React.useState(initialOpen);
      const [mounted, setMounted] = React.useState(true);

      function change(pair, text) {
        record('change', encode(pair), text);
        if (profile.owner === undefined && profile.visibility !== 'close-on-change') {
          setValue(pair);
          return;
        }

        ReactDOM.flushSync(() => {
          if (profile.owner === 'replace') setValue(replacement);
          if (profile.owner === 'remove') setMounted(false);
          if (profile.visibility === 'close-on-change') setOpen(false);
        });
      }

      function openChange(next) {
        record('open', next);
        if (!next && profile.visibility === 'close-on-request') {
          ReactDOM.flushSync(() => setOpen(false));
        }
      }

      function keyDown(event) {
        const editor = event.currentTarget;
        record('key', event.key, editor.id, editor.value, event.defaultPrevented);
        if (profile.textarea && event.key === 'Enter') event.preventDefault();
      }

      /** Records the native focus movement as delivered by the source endpoint callback. */
      function recordFocus(kind, event, { range }) {
        const { currentTarget: editor, relatedTarget: related } = event;
        if (!(editor instanceof HTMLInputElement || editor instanceof HTMLTextAreaElement)) return;

        record(kind, range, editor.id, editor.value, related instanceof Element ? related.id : null);
      }

      const clock = profile.mode === 'clock' || profile.mode === 'clock-alias';
      const restrictions = profile.restricted
        ? clock ? { disabledTime } : { disabledDate }
        : undefined;
      return h(antd.ConfigProvider, { theme: { token: { motion: false } } },
        mounted ? h('div', { id: 'range-edit-host' }, h(Picker, {
          ...restrictions, value, open, defaultOpen: true, format, allowClear: false,
          id: { start: 'range-edit-start', end: 'range-edit-end' },
          ...(profile.mode === 'clock-alias' ? { picker: 'time' } : {}),
          ...(profile.mode === 'datetime' ? { showTime: true } : {}),
          needConfirm: profile.needConfirm, disabled: profile.disabled, order: profile.order,
          allowEmpty: profile.allowEmpty, preserveInvalidOnBlur: profile.preserve,
          components: profile.textarea ? { input: Textarea } : undefined,
          renderExtraFooter: profile.panelFocus ? () =>
            h('button', { id: 'range-edit-panel', type: 'button' }, 'Panel control') : undefined,
          onFocus: profile.focusEvents ? (event, info) => recordFocus('focus', event, info) : undefined,
          onBlur: profile.focusEvents ? (event, info) => recordFocus('blur', event, info) : undefined,
          onCalendarChange: (next, text, info) => record('calendar', encode(next), text, info),
          onChange: change, onOpenChange: openChange, onKeyDown: keyDown,
          onOk: () => record('ok')
        })) : null,
        h('button', { id: 'range-edit-next', type: 'button' }, 'Next control'),
        h('button', { id: 'range-edit-close', type: 'button', onClick: () => setOpen(false) }, 'Close'),
        h('output', { id: 'range-edit-model', hidden: true }, JSON.stringify(encode(value))));
    }

    const root = ReactDOM.createRoot(document.getElementById('root'));
    ReactDOM.flushSync(() => root.render(h(Owner)));
    return antd.version;
  }, props);
  assert.equal(actualVersion, version);
}

/** Rejects diagnostics and captures native editor actions with a fresh owner for each profile. */
async function capture(browser, scripts) {
  const cases = [];
  for (const profile of pickerRangeEditorProfiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId: timeZone });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (message.type() === 'error' || message.type() === 'warning') errors.push(message.text());
    });
    try {
      await page.clock.setFixedTime(time);
      await mount(page, scripts, profile);
      cases.push({ id: profile.id, ...await observePickerRangeEditor(page, profile) });
      assert.deepEqual(errors, [], profile.id);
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
