// Records authored Calendar nodes and selection from the verified React distribution.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  calendarProducerClock, calendarProducerCustomValue, calendarProducerDisabled,
  calendarProducerOutput, calendarProducerValue, calendarProducerViewport,
  observeCalendarRenderProducer
} from '../calendar-render-producer-driver.ts';

/** Mounts the original Calendar with the same fixture inputs and callback results. */
async function mount(page, full) {
  const version = await page.evaluate(({ full, value, customValue, disabled }) => {
    const { React, ReactDOM, dayjs, antd, calendarProducerOutput } = window;
    const h = React.createElement;
    const trace = document.querySelector('[data-producer-events]');
    const events = [];

    /** Preserves the emitted order and timestamp as React invokes each handler. */
    function record(kind, date, detail) {
      events.push([kind, date.toISOString(), detail].filter(Boolean).join(':'));
      trace.textContent = JSON.stringify(events);
    }

    /** The fallback makes accidental calls to cellRender apparent in full replacement mode. */
    function cellRender(current, info) {
      return full ? 'Unexpected fallback' : renderCell(current, info);
    }

    /** Exercises transparent results as well as the prebuilt inner cell. */
    function renderCell(current, info) {
      const key = current.format(info.type === 'date' ? 'YYYY-MM-DD' : 'YYYY-MM');
      switch (calendarProducerOutput(key)) {
        case 'zero': return 0;
        case 'empty': return null;
        case 'false': return false;
        case 'wrap': {
          const metadata = [current.toISOString(), info.today.format('YYYY-MM-DD'),
            info.prefixCls, info.type, info.locale.locale].join('|');
          return [h('em', { key: 'marker', 'data-produced-cell': metadata }, 'Cell '),
            [React.cloneElement(info.originNode, { key: 'origin' })], [' / ', 0]];
        }
        default: return info.originNode;
      }
    }

    /** Supplies live header controls or an intentionally empty header. */
    function headerRender(info) {
      if (full) {
        return null;
      }

      return h('div', { 'data-produced-header': info.type, 'data-value': info.value.toISOString() },
        h('button', { type: 'button', onClick: () => info.onTypeChange('year') }, 'Change mode'),
        h('button', { type: 'button', onClick: () => info.onChange(dayjs(customValue)) }, 'Change date'));
    }

    const root = ReactDOM.createRoot(document.querySelector('#mount'));
    ReactDOM.flushSync(() => root.render(h(antd.ConfigProvider, { theme: { token: { motion: false } } },
      h(antd.Calendar, {
        defaultValue: dayjs(value), fullscreen: false, showWeek: true,
        disabledDate: date => date.format('YYYY-MM-DD') === disabled,
        headerRender, cellRender, fullCellRender: full ? renderCell : undefined,
        onPanelChange: (date, mode) => record('panel', date, mode),
        onChange: date => record('change', date),
        onSelect: (date, info) => record('select', date, info.source)
      }))));
    return antd.version;
  }, {
    full, value: calendarProducerValue, customValue: calendarProducerCustomValue,
    disabled: calendarProducerDisabled
  });
  assert.equal(version, antDesignReactReference.version);
}

/** Uses a fresh page for each full and partial content scenario. */
async function capture(browser, scripts) {
  const cases = [];
  for (const full of [false, true]) {
    const { locale, timeZone } = antDesignReactReference;
    const page = await browser.newPage({ viewport: calendarProducerViewport, locale, timezoneId: timeZone });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) errors.push(message.text());
    });
    try {
      await page.clock.setFixedTime(calendarProducerClock);
      await page.setContent('<section id="calendar-render-producer"><div id="mount"></div>'
        + '<output data-producer-events>[]</output></section>');
      for (const content of scripts) await page.addScriptTag({ content });
      await page.addScriptTag({ content: 'window.calendarProducerOutput = ' + calendarProducerOutput });
      await mount(page, full);
      const frames = await observeCalendarRenderProducer(page, full);
      assert.deepEqual(errors, []);
      cases.push({ full, frames });
    }
    finally {
      await page.close();
    }
  }
  return cases;
}

const output = process.argv[2];
assert.ok(output, 'Pass an output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const cases = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), cases);
  const reference = {
    ...antDesignReactReference, rcPicker: '1.12.2', repeat: 2,
    viewport: calendarProducerViewport, browser: browser.version()
  };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
