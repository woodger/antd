// Records format-driven editor settings from the pinned React bundle and its server renderer.
import { strict as assert } from 'node:assert';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const reference = JSON.parse(readFileSync(
  'tests/reference/ant-design-picker-editor-options-reference.json', 'utf8'
)).reference;
const initial = '2024-09-15T12:34:56.789Z';
const final = '2024-09-19T17:45:29.123Z';
const startEdit = { endpoint: 'start', text: '2024-09-17' };
const endEdit = { endpoint: 'end', text: '2024-09-21' };
const dateEdits = { date: [startEdit], range: [startEdit, endEdit] };
const emptyLocaleFormats = [
  { picker: 'date', field: 'fieldDateFormat' },
  { picker: 'date', field: 'fieldDateTimeFormat', showTime: true },
  { picker: 'week', field: 'fieldWeekFormat' },
  { picker: 'month', field: 'fieldMonthFormat' },
  { picker: 'quarter', field: 'fieldQuarterFormat' },
  { picker: 'year', field: 'fieldYearFormat' }
].flatMap(({ picker, field, showTime }) => ['date', 'range'].map(owner => ({
  id: `${owner === 'range' ? 'range-' : ''}${showTime ? 'datetime' : picker}-empty-locale-format`,
  owner,
  picker,
  showTime,
  localeLang: { [field]: '' },
  edit: field === 'fieldDateFormat' ? dateEdits[owner] : undefined
})));
const profiles = [
  { id: 'date', owner: 'date', widths: true },
  { id: 'date-time', owner: 'date', picker: 'time' },
  { id: 'date-time-localized', owner: 'date', picker: 'time',
    localeLang: { fieldTimeFormat: 'HH [hours] mm' } },
  { id: 'datetime', owner: 'date', showTime: true, widths: true },
  { id: 'week', owner: 'date', picker: 'week' },
  { id: 'month', owner: 'date', picker: 'month' },
  { id: 'quarter', owner: 'date', picker: 'quarter' },
  { id: 'year', owner: 'date', picker: 'year' },
  { id: 'range', owner: 'range', widths: true },
  { id: 'datetime-range', owner: 'range', showTime: true },
  { id: 'range-time', owner: 'range', picker: 'time' },
  { id: 'time', owner: 'time', widths: true },
  { id: 'time-range', owner: 'time-range' },
  { id: 'date-multiple', owner: 'date', multiple: true },
  { id: 'time-multiple', owner: 'time', multiple: true },
  { id: 'date-mask', owner: 'date', format: { format: 'YYYY-MM-DD HH:mm:ss', type: 'mask' }, showTime: true },
  { id: 'time-mask', owner: 'time', format: { format: 'HH:mm:ss.SSS', type: 'mask' } },
  { id: 'long-format', owner: 'date', format: '[Publication] YYYY-MM-DD', widths: true },
  { id: 'date-format-function', owner: 'date', format: '@display', inputReadOnly: false, update: 'YYYY/MM/DD' },
  { id: 'date-first-function', owner: 'date', format: ['@display', 'YYYY-MM-DD'], update: ['YYYY/MM/DD', '@display'] },
  { id: 'range-first-function', owner: 'range', format: ['@display', 'YYYY-MM-DD'], inputReadOnly: false, update: 'YYYY/MM/DD' },
  { id: 'datetime-first-function', owner: 'date', showTime: true, format: ['@display', 'YYYY-MM-DD HH:mm:ss'] },
  { id: 'time-first-function', owner: 'time', format: ['@display', 'HH:mm:ss'], inputReadOnly: false, update: ['HH:mm', '@display'] },
  { id: 'time-range-last-function', owner: 'time-range', format: ['HH:mm', '@display'], update: '@display' },
  { id: 'explicit-readonly', owner: 'date', inputReadOnly: true },
  ...emptyLocaleFormats,
  { id: 'range-localized-to-empty-format', owner: 'range',
    localeLang: { fieldDateFormat: 'DD/MM/YYYY' }, updateLocaleLang: { fieldDateFormat: '' } }
];

/** Verifies bundle members against the earlier editor capture. */
function hash(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

/** Reads the unmodified archive member after checking its provenance. */
function readScript({ name, member, sha256, scriptSha256 }) {
  const archive = '.upstream/artifacts/' + name;
  assert.equal(hash(readFileSync(archive)), sha256, archive);
  const bytes = execFileSync('tar', ['-xOzf', archive, member], { maxBuffer: 8 * 1024 * 1024 });
  assert.equal(hash(bytes), scriptSha256, member);
  return bytes.toString();
}

const scripts = reference.archives.map(readScript);
const dayjs = readFileSync('node_modules/dayjs/dayjs.min.js', 'utf8');
assert.equal(hash(dayjs), reference.dayjs.sha256);
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
  args: process.platform === 'linux' ? ['--enable-gpu', '--use-angle=vulkan'] : ['--enable-gpu']
});

try {
  const viewport = { width: 1200, height: 800 };
  const page = await browser.newPage({ viewport, timezoneId: 'UTC', locale: 'en-US' });
  const clock = new Date(initial);
  await page.clock.setFixedTime(clock);
  await page.setContent('<!doctype html><html lang="en"><meta charset="UTF-8"><body></body>');
  for (const script of [...scripts.slice(0, 3), dayjs, scripts[3]]) {
    await page.addScriptTag({ content: script });
  }
  assert.equal(await page.evaluate(() => window.antd.version), reference.version);
  const samples = [];
  for (const profile of profiles) {
    const observation = await page.evaluate(async ({ profile, initial, final }) => {
      const { antd, dayjs, React, ReactDOM, ReactDOMServer } = window;
      const { DatePicker, TimePicker, ConfigProvider } = antd;
      const sources = {
        date: DatePicker,
        range: DatePicker.RangePicker,
        time: TimePicker,
        'time-range': TimePicker.RangePicker
      };
      const dateRange = profile.owner.endsWith('range');
      const first = dayjs(initial);
      const last = dayjs(final);
      const value = dateRange || profile.multiple ? [first, last] : first;
      const create = React.createElement;
      const host = document.createElement('div');
      const events = [];
      const changes = [];
      const display = date => 'Review cutoff ' + date.format('YYYY-MM-DD HH:mm:ss');

      /** Supplies identical controlled values when the owner changes only the format. */
      function makePicker(format, localeLang) {
        const options = {
          ...(profile.picker ? { picker: profile.picker } : {}),
          showTime: profile.showTime,
          multiple: profile.multiple,
          inputReadOnly: profile.inputReadOnly,
          value,
          id: dateRange ? { start: 'format-start', end: 'format-end' } : 'format-start',
          locale: localeLang ? { lang: localeLang } : undefined,
          format: Array.isArray(format) ? format.map(item => item === '@display' ? display : item)
            : format === '@display' ? display : format,
          onOpenChange: open => events.push(['open', open]),
          onCalendarChange: () => events.push(['calendar']),
          onChange: (_, text) => {
            events.push(['change']);
            changes.push(text);
          }
        };
        return create(ConfigProvider, { theme: { hashed: false, token: { motion: false } } },
          create(sources[profile.owner], options));
      }

      /** Reads the actual input fields in both server and mounted markup. */
      function readFields(root) {
        return Array.from(root.querySelectorAll('input'), editor => ({
          size: editor.getAttribute('size'),
          readOnly: editor.readOnly,
          text: editor.value
        }));
      }

      /** Uses the native value setter so React observes the same input and Enter as the replay. */
      async function editField({ endpoint, text }) {
        const editor = host.querySelector(`#format-${endpoint}`);
        const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');

        editor.focus();
        await new Promise(requestAnimationFrame);
        ReactDOM.flushSync(() => {
          descriptor.set.call(editor, text);
          const input = new InputEvent('input', { bubbles: true, data: text });
          editor.dispatchEvent(input);
        });
        ReactDOM.flushSync(() => {
          const enter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true });
          editor.dispatchEvent(enter);
        });
        await new Promise(requestAnimationFrame);
      }

      const parser = document.createElement('div');
      const picker = makePicker(profile.format, profile.localeLang);
      parser.innerHTML = ReactDOMServer.renderToString(picker);
      const server = readFields(parser);
      document.body.append(host);
      const root = ReactDOM.createRoot(host);
      ReactDOM.flushSync(() => root.render(picker));
      const initialFields = readFields(host);
      const width = profile.widths ? host.firstElementChild.getBoundingClientRect().width : null;
      const original = host.querySelector('input');
      let update = null;
      if (profile.update || profile.updateLocaleLang) {
        original.focus();
        const next = makePicker(profile.update ?? profile.format,
          profile.updateLocaleLang ?? profile.localeLang);
        ReactDOM.flushSync(() => root.render(next));
        await new Promise(requestAnimationFrame);
        await new Promise(requestAnimationFrame);
        update = {
          fields: readFields(host),
          sameEditor: host.querySelector('input') === original,
          focused: document.activeElement === original,
          events: [...events]
        };
      }
      for (const step of profile.edit ?? []) {
        await editField(step);
      }
      const edited = profile.edit ? changes : undefined;
      ReactDOM.flushSync(() => root.unmount());
      host.remove();
      return { profile, server, initial: initialFields, width, update, edited };
    }, { profile, initial, final });
    if (profile.edit) assert.equal(observation.edited.length, 1, profile.id);
    samples.push(observation);
  }
  writeFileSync(process.argv[2], JSON.stringify({
    reference: { ...reference, viewport, browser: browser.version(), initial, final },
    samples
  }, null, 2) + '\n');
  console.log(`Captured ${samples.length} profiles.`);
}
finally {
  await browser.close();
}
