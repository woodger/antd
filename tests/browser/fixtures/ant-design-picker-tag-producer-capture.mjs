// Captures authored multiple-picker tags from the verified React distribution.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { runInContext } from 'node:vm';
import { chromium } from '@playwright/test';
import {
  antDesignReactReference, createAntDesignReactServerContext, loadAntDesignReactScripts
} from './ant-design-react-source.mjs';

const dates = ['2025-01-03T08:15:00', '2025-02-19T21:30:00'];
const profiles = [
  { id: 'date', maxTagCount: 1, format: 'YYYY/MM/DD' },
  { id: 'month', picker: 'month', maxTagCount: 1, disabled: true },
  { id: 'empty-render', maxTagCount: 1, blank: true },
  { id: 'zero-limit', maxTagCount: 0 },
  { id: 'responsive', maxTagCount: 'responsive' },
  { id: 'time', format: 'HH:mm' },
  { id: 'child-time', format: 'HH:mm' },
  { id: 'root-time', picker: 'time', format: 'HH:mm' },
  { id: 'single', multiple: false }
];

/** Reads the original dates, callback fields, and mounted output without a DOM. */
function captureServer() {
  const context = createAntDesignReactServerContext();
  return runInContext(`(() => {
    const h = React.createElement;
    const dates = ${JSON.stringify(dates)}.map(date => dayjs(date));
    return ${JSON.stringify(profiles)}.map(({ id, blank, multiple = true, ...props }) => {
      const Component = id === 'time' ? antd.TimePicker : id === 'child-time' ? antd.DatePicker.TimePicker : antd.DatePicker;
      const calls = [];
      const body = ReactDOMServer.renderToString(h(Component, {
        ...props, multiple, defaultValue: multiple ? dates : dates[0],
        tagRender(info) {
          calls.push({ keys: Object.keys(info), label: info.label, index: dates.indexOf(info.value),
            disabled: info.disabled, closable: info.closable, closeType: typeof info.onClose });
          return blank ? false : [h('b', { key: 'label', 'data-produced-picker-tag': '' }, info.label), [false, 0]];
        }
      }));
      const summary = />(\\+ \\d+ \\.\\.\\.)<\\/span>/.exec(body.replace(/<!--.*?-->/g, ''))?.[1] ?? null;
      return { id, calls, summary,
        markers: (body.match(/data-produced-picker-tag/g) ?? []).length };
    });
  })()`, context);
}

/** Removes one rendered tag from a real controlled picker with the original date objects. */
async function captureRemoval(browser, scripts, id) {
  const { locale, timeZone } = antDesignReactReference;
  const page = await browser.newPage({ locale, timezoneId: timeZone, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (['error', 'warning'].includes(message.type())) errors.push(message.text());
  });
  try {
    await page.setContent('<main id="mount"></main>');
    for (const content of scripts) await page.addScriptTag({ content });
    const version = await page.evaluate(({ id, dates }) => {
      const { React, ReactDOM, antd, dayjs } = window;
      const h = React.createElement;
      const Component = id === 'time' ? antd.TimePicker : antd.DatePicker;
      const initial = dates.map(date => dayjs(date));
      const events = [];
      window.readPickerTags = () => {
        const input = document.querySelector('.ant-picker input');
        const button = document.querySelector('[data-produced-picker-tag]');
        const summary = document.querySelector('.ant-picker-selection-overflow-item-rest');
        return {
          value: input.value, focused: input === document.activeElement,
          tag: button.parentElement.textContent, summary: summary?.textContent?.trim() || null,
          events: events.slice()
        };
      };

      /** Keeps the selection controlled while recording events from the picker. */
      function Fixture() {
        const [value, setValue] = React.useState(initial);
        return h(antd.ConfigProvider, { theme: { token: { motion: false } } }, h(Component, {
          multiple: true, maxTagCount: 1, value, format: id === 'time' ? 'HH:mm' : 'YYYY/MM/DD',
          tagRender(info) {
            return [h('button', {
              key: 'remove', type: 'button', 'aria-label': 'Remove selected date', 'data-produced-picker-tag': '',
              onMouseDown(event) {
                event.preventDefault();
                event.stopPropagation();
              }, onClick: info.onClose
            }, info.label), [false, 0]];
          },
          onCalendarChange(next, text, info) {
            events.push(['calendar', next.map(date => initial.indexOf(date)), text, info]);
          },
          onChange(next, text) {
            events.push(['change', next.map(date => initial.indexOf(date)), text]);
            setValue(next);
          },
          onOpenChange(open) { events.push(['open', open]); }
        }));
      }

      const root = ReactDOM.createRoot(document.getElementById('mount'));
      ReactDOM.flushSync(() => root.render(h(Fixture)));
      return antd.version;
    }, { id, dates });
    assert.equal(version, antDesignReactReference.version);
    await page.locator('.ant-picker input').focus();
    const before = await page.evaluate(() => window.readPickerTags());
    await page.getByRole('button', { name: 'Remove selected date' }).click();
    await page.waitForFunction(() => window.readPickerTags().events.some(event => event[0] === 'change'));
    const after = await page.evaluate(() => window.readPickerTags());
    assert.deepEqual(errors, [], id);
    return { id, before, after };
  }
  finally {
    await page.close();
  }
}

const output = process.argv[2];
assert.ok(output, 'Pass an output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
  args: process.platform === 'linux' ? ['--enable-gpu', '--use-angle=vulkan'] : ['--enable-gpu']
});
try {
  const runs = [];
  for (let index = 0; index < 2; index++) {
    runs.push([await captureRemoval(browser, scripts, 'date'), await captureRemoval(browser, scripts, 'time')]);
  }
  assert.deepEqual(runs[0], runs[1]);
  const server = JSON.stringify(captureServer());
  assert.equal(JSON.stringify(captureServer()), server);
  const reference = { ...antDesignReactReference, browser: browser.version(), repeat: runs.length };
  writeFileSync(output, JSON.stringify({ reference, dates, profiles, server: JSON.parse(server), removal: runs[0] }, null, 2) + '\n');
}
finally {
  await browser.close();
}
