// Records the outside press and focus behavior of the published picker components.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts }
  from './ant-design-react-source.mjs';
import { pauseOutsidePressClock }
  from '../popup/overlay-outside-press-driver.ts';
import { observePickerOutsidePress, pickerOutsideProfiles }
  from '../picker/picker-outside-press-driver.ts';

const { version, locale, timeZone } = antDesignReactReference;
const viewport = { width: 1100, height: 735 };

/** Mounts one public picker or Select with controlled visibility and its neighbors. */
function mountReact(profile) {
  const { createElement: h, useState } = React;
  const { ConfigProvider, DatePicker, Popover, Select, Slider, TimePicker, Tooltip } = antd;
  const candidates = {
    date: DatePicker,
    'date-range': DatePicker.RangePicker,
    time: TimePicker,
    'time-range': TimePicker.RangePicker,
    select: Select
  };
  const Widget = candidates[profile.family];
  const first = dayjs('2025-06-18T10:15:00');
  const time = profile.family.startsWith('time');
  const range = profile.family.endsWith('-range');
  const last = dayjs(time ? '2025-06-18T11:15:00' : '2025-06-24T11:15:00');

  /** Keeps the event journal in the same owner that can accept each close. */
  function Fixture() {
    const [open, commit] = useState(true);
    const [events, setEvents] = useState([]);

    /** Appends a notification in native callback order. */
    function record(event) {
      setEvents(previous => [...previous, event]);
    }

    /** Applies a request only when the scenario accepts ownership updates. */
    function request(next) {
      record(next ? 'open' : 'close');
      if (profile.accept) commit(next);
    }

    // The press cases keep focus still to isolate dismissal from an ordinary blur.
    const stopFocus = event => event.preventDefault();
    const owned = h(Popover, {
      open: true, unique: false, trigger: [], getPopupContainer: node => node.ownerDocument.body,
      content: h('button', { id: 'picker-press-peer', type: 'button', onMouseDown: stopFocus },
        'Owned control')
    }, h('span', null, 'Owned trigger'));
    const settings = {
      open, classNames: { popup: { root: 'picker-press-primary' } }, onOpenChange: request
    };
    const pickerOptions = {
      ...settings,
      defaultValue: range ? [first, last] : first,
      needConfirm: true,
      ...(time ? { format: 'HH:mm' } : {}),
      onFocus: () => record('focus'),
      onBlur: () => record('blur'),
      onCalendarChange: () => record('calendar'),
      onChange: () => record('change'),
      panelRender: profile.peer === 'owned' ? renderPanel : undefined
    };
    const selectOptions = {
      ...settings,
      style: { width: 210 },
      options: [{ value: 'alpha', label: 'Alpha' }]
    };
    const options = profile.family === 'select' ? selectOptions : pickerOptions;

    /** Adds the trigger for the owned portal while retaining the calendar or clock. */
    function renderPanel(content) {
      return h('div', null, owned, content);
    }

    const neighbor = h(Tooltip, {
      open: true, unique: false, trigger: [], getPopupContainer: node => node.ownerDocument.body,
      title: h('button', { id: 'picker-press-peer', type: 'button' }, 'Tooltip peer')
    }, h('span', null, 'Tooltip trigger'));

    return h(ConfigProvider, { theme: { token: { motion: false } } },
      h('div', { id: 'picker-press-stage', style: { margin: '65px 45px' } }, h(Widget, options)),
      profile.peer === 'neighbors' && h('div', null,
        h('div', {
          style: {
            position: 'absolute',
            top: 365,
            left: 665
          }
        }, neighbor),
        h('div', { id: 'picker-press-range',
          style: {
            position: 'absolute',
            top: 513,
            left: 665,
            width: 255
          }
        }, h(Slider, { range: true, defaultValue: [30, 65],
          tooltip: { open: false, formatter: null }, ariaLabelForHandle: ['First', 'Last'] }))),
      profile.peer === 'picker' && h('div', {
        style: {
          position: 'absolute',
          top: 70,
          left: 690
        }
      }, h(DatePicker, { open: true, defaultValue: first,
        classNames: { popup: { root: 'picker-press-neighbor' } } })),
      h('div', {
        style: {
          position: 'absolute',
          top: 640,
          left: 760
        }
      },
        h('button', { id: 'picker-press-outside', type: 'button', onMouseDown: stopFocus },
          'Outside target'),
        h('button', { id: 'picker-press-focus', type: 'button' }, 'Focus outside')),
      h('output', { id: 'picker-press-events', hidden: true }, JSON.stringify(events)));
  }

  const root = ReactDOM.createRoot(document.getElementById('root'));
  ReactDOM.flushSync(() => root.render(h(Fixture)));
}

/** Isolates native touch, focus and motion for each controlled owner. */
async function capture(browser, scripts) {
  const cases = {};
  for (const profile of pickerOutsideProfiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId: timeZone, hasTouch: true });
    page.setDefaultTimeout(7500);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) errors.push(message.text());
    });
    try {
      await page.setContent('<!doctype html><div id="root"></div>');
      await pauseOutsidePressClock(page);
      for (const script of scripts) await page.addScriptTag({ content: script });
      assert.equal(await page.evaluate(() => antd.version), version);
      await page.evaluate(mountReact, profile);
      cases[profile.id] = await observePickerOutsidePress(page, profile);
      assert.deepEqual(errors, [], profile.id);
    }
    catch (error) {
      throw new Error('Could not record picker outside presses for ' + profile.id
        + ' ' + JSON.stringify(errors), { cause: error });
    }
    finally {
      await page.close();
    }
  }
  return cases;
}

const [output] = process.argv.slice(2);
assert.ok(output, 'Pass the picker outside press reference output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const cases = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), cases);
  const reference = { ...antDesignReactReference, viewport, browser: browser.version(), repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
