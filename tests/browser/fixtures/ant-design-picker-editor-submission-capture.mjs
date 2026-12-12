// Captures DatePicker editor actions against the verified Ant Design React release.
import { strict as assert } from 'node:assert';
import { readFileSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  observePickerEditorSubmission, pickerEditorSubmissions, submissionFormat, submissionInitial,
  submissionReplacement, submissionTime
} from '../picker/picker-editor-submission-driver.ts';

const { version, locale, timeZone } = antDesignReactReference;
const viewport = { width: 1000, height: 700 };
const time = new Date(submissionTime);
const opaqueSource = stripTypeScriptTypes(readFileSync(
  new URL('opaque-picker-date-adapter.ts', import.meta.url), 'utf8'
));

/** Mounts one owner with synchronous handlers for submission and close. */
async function mount(page, scripts, profile) {
  await page.setContent('<main id="root"></main><output id="submission-events" hidden>[]</output>');
  await page.addStyleTag({ content: `#submission-next {
    position: fixed;
    top: 24px;
    right: 24px;
  }` });
  for (const content of scripts) await page.addScriptTag({ content });

  if (profile.kind === 'generated') {
    await page.addScriptTag({ type: 'module', content: opaqueSource
      + '\nwindow.submissionAdapter = { opaqueDate, opaquePickerAdapter };' });
    await page.waitForFunction(() => window.submissionAdapter !== undefined);
  }

  const data = { profile, format: submissionFormat(profile), submissionInitial, submissionReplacement };
  const actualVersion = await page.evaluate(({ profile, format, submissionInitial, submissionReplacement }) => {
    const { React, ReactDOM, antd, dayjs, submissionAdapter } = window;
    const h = React.createElement;
    const makeDate = submissionAdapter ? submissionAdapter.opaqueDate : dayjs;
    const initial = profile.empty ? null : makeDate(submissionInitial);
    const replacement = makeDate(submissionReplacement);
    const Picker = submissionAdapter
      ? antd.DatePicker.generatePicker(submissionAdapter.opaquePickerAdapter) : antd.DatePicker;
    const originalOpen = profile.visibility === undefined ? undefined : profile.visibility !== 'closed';
    const output = document.getElementById('submission-events');
    const events = [];

    /** Reads the timestamp independently of the current editor format. */
    function dateText(date) {
      if (!date) return null;
      if (!submissionAdapter) return date.toISOString();

      const value = new Date(date.stamp);
      return value.toISOString();
    }

    /** Retains the event ledger when a callback removes the picker. */
    function record(...event) {
      events.push(event);
      output.textContent = JSON.stringify(events);
    }

    /** Passes only textarea attributes while keeping the original editor ref. */
    const Textarea = React.forwardRef(({ type: _type, size: _size, ...props }, ref) =>
      h('textarea', { ...props, ref }));

    /** Supplies the accepted value and reacts to each public callback independently. */
    function Owner() {
      const [accepted, setAccepted] = React.useState(initial);
      const [open, setOpen] = React.useState(originalOpen);
      const [mounted, setMounted] = React.useState(true);
      const value = profile.owner === 'uncontrolled' ? undefined : accepted;

      function calendarChange(date, text, info) {
        const iso = dateText(date);
        record('calendar', iso, text, info);
        if (profile.onRollback === 'unmount' && iso === dateText(initial)) setMounted(false);
      }

      function change(date, text) {
        record('change', dateText(date), text);
        if (profile.owner === undefined && profile.visibility !== 'close-on-change') return;

        ReactDOM.flushSync(() => {
          if (profile.owner === 'accept') setAccepted(date);
          if (profile.owner === 'replace') setAccepted(replacement);
          if (profile.owner === 'clone') setAccepted(makeDate(submissionInitial));
          if (profile.owner === 'unmount') setMounted(false);
          if (profile.visibility === 'close-on-change') setOpen(false);
        });
      }

      function openChange(next) {
        record('open', next);
        if (next || !profile.onClose && profile.visibility !== 'close-on-request') return;

        ReactDOM.flushSync(() => {
          if (profile.visibility === 'close-on-request') setOpen(false);
          if (profile.onClose === 'replace') setAccepted(replacement);
          if (profile.onClose === 'unmount') setMounted(false);
        });
      }

      function keyDown(event) {
        record('key', event.key, event.currentTarget.value, event.defaultPrevented);
        if (profile.kind === 'textarea' && event.key === 'Enter') event.preventDefault();
      }

      const picker = profile.kind === 'week' || profile.kind === 'year' ? profile.kind : 'date';
      return h(antd.ConfigProvider, { theme: { token: { motion: false } } },
        mounted ? h('div', { id: 'submission-host' }, h(Picker, {
          id: 'submission-input', defaultOpen: true, open, format,
          allowClear: profile.allowClear ?? false,
          picker, showTime: profile.kind === 'datetime',
          value, defaultValue: initial, needConfirm: profile.confirm,
          preserveInvalidOnBlur: profile.preserve,
          disabledDate: profile.edit === 'blocked'
            ? date => dateText(date)?.startsWith('2024-06-24') : undefined,
          components: profile.kind === 'textarea' ? { input: Textarea } : undefined,
          onCalendarChange: calendarChange, onChange: change, onOpenChange: openChange,
          onKeyDown: keyDown, onOk: () => record('ok'), onClear: () => record('clear')
        })) : null,
        h('button', { id: 'submission-next', type: 'button' }, 'Next control'),
        h('button', { id: 'submission-close', type: 'button', onClick: () => setOpen(false) }, 'Close'),
        h('output', { id: 'submission-value', hidden: true }, JSON.stringify(dateText(value))));
    }

    const root = ReactDOM.createRoot(document.getElementById('root'));
    ReactDOM.flushSync(() => root.render(h(Owner)));
    return antd.version;
  }, data);
  assert.equal(actualVersion, version);
}

/** Captures the complete public sequence and rejects browser errors. */
async function capture(browser, scripts) {
  const cases = [];
  for (const profile of pickerEditorSubmissions) {
    const page = await browser.newPage({ viewport, locale, timezoneId: timeZone });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (message.type() === 'error' || message.type() === 'warning') errors.push(message.text());
    });
    try {
      await page.clock.setFixedTime(time);
      await mount(page, scripts, profile);
      const observation = await observePickerEditorSubmission(page, profile);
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
