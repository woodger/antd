// Captures default picker icons and the live provider update in the published Ant Design UMD.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  pickerIconDate, pickerIconEndDate, pickerIconProfiles, pickerIconTheme, observePickerIcons
} from '../picker/picker-icon-prefix-driver.ts';

const viewport = { width: 1000, height: 640 };

/** Mounts five stock pickers and one authored-icon control under a live provider. */
async function mount(page, scripts, profile) {
  await page.setContent('<div id="mount"></div>');
  for (const content of scripts) {
    await page.addScriptTag({ content });
  }

  const version = await page.evaluate(({ profile, theme, first, last }) => {
    const { React, ReactDOM, antd, dayjs } = window;
    const { createElement: h, useState } = React;
    const { ConfigProvider, DatePicker, TimePicker } = antd;
    const prefixCls = profile.id === 'canonical' ? undefined : profile.component;
    const start = dayjs(`${first}T09:05:00`);
    const end = dayjs(`${last}T14:10:00`);
    const dates = [start, end];
    const individual = { prefixCls, defaultValue: start, open: false };
    const sequence = { prefixCls, defaultValue: dates, open: false };
    const authoredSuffix = h('svg', { 'data-authored-picker-icon': '', width: 13, height: 13,
      viewBox: '0 0 13 13' }, h('circle', { cx: 6.5, cy: 6.5, r: 4 }));
    const authoredClear = h('span', { 'data-authored-picker-clear': '' }, '×');

    /** Records callbacks while namespace changes leave each picker instance in its own cell. */
    function Fixture() {
      const [namespace, setNamespace] = useState('glyph');
      const [reset, setReset] = useState(false);
      const [events, setEvents] = useState([]);

      /** Counts public change notifications, including unexpected duplicate calls. */
      function record(event) {
        setEvents(events => [...events, event]);
      }

      return h('main', { 'data-picker-icons': reset ? 'anticon' : namespace },
        h('input', { id: 'picker-icon-namespace', 'aria-label': 'Picker icon prefix',
          defaultValue: 'glyph', onInput: event => setNamespace(event.currentTarget.value) }),
        h('button', { id: 'picker-default-icons', type: 'button', onClick: () => setReset(true) },
          'Use default namespace'),
        h('output', { id: 'picker-icon-events' }, events.join('|')),
        h(ConfigProvider, { iconPrefixCls: namespace, prefixCls: profile.root,
          direction: profile.direction, theme },
        h(ConfigProvider, { iconPrefixCls: reset ? 'anticon' : '' },
        h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12 } },
        h('div', { id: 'picker-icon-date' }, h(DatePicker, { ...individual,
          onChange: value => record(value === null ? 'date:empty' : 'date:value') })),
        h('div', { id: 'picker-icon-range' }, h(DatePicker.RangePicker, sequence)),
        h('div', { id: 'picker-icon-time' }, h(TimePicker, individual)),
        h('div', { id: 'picker-icon-time-range' }, h(TimePicker.RangePicker, { ...sequence,
          onChange: value => record(value === null ? 'time-range:empty' : 'time-range:value') })),
        h('div', { id: 'picker-icon-multiple' }, h(DatePicker, { ...sequence, multiple: true,
          onChange: value => record(`multiple:${value?.map(date => date.format('YYYY-MM-DD')).join(',') ?? ''}`) })),
        h('div', { id: 'picker-icon-authored' }, h(DatePicker, { ...individual,
          suffixIcon: authoredSuffix, allowClear: { clearIcon: authoredClear } }))))));
    }

    const root = ReactDOM.createRoot(document.getElementById('mount'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, { profile, theme: pickerIconTheme, first: pickerIconDate, last: pickerIconEndDate });
  assert.equal(version, antDesignReactReference.version);
}

/** Runs every profile with separate provider and CSS caches. */
async function capture(browser, scripts) {
  const { locale, timeZone: timezoneId } = antDesignReactReference;
  const samples = {};
  for (const profile of pickerIconProfiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId });
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) errors.push(message.text());
    });

    try {
      await mount(page, scripts, profile);
      samples[profile.id] = await observePickerIcons(page, profile);
      assert.deepEqual(errors, [], profile.id);
    }
    catch (error) {
      throw new Error(profile.id, { cause: error });
    }
    finally {
      await page.close();
    }
  }
  return samples;
}

const output = process.argv[2];
assert.ok(output, 'Pass the reference output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
  args: process.platform === 'linux' ? ['--enable-gpu', '--use-angle=vulkan'] : ['--enable-gpu']
});
try {
  const samples = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), samples);
  const reference = { ...antDesignReactReference, viewport, repeat: 2, profiles: pickerIconProfiles };
  writeFileSync(output, JSON.stringify({ reference, samples }, null, 2) + '\n');
}
finally {
  await browser.close();
}
