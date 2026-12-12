// Records React callback metadata, cell content, and selection through transparent picker cells.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { observePickerCellProducer } from '../picker-cell-producer-driver.ts';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  pickerCellClock, pickerCellClockFormat, pickerCellKey, pickerCellObservation, pickerCellOutput,
  pickerCellProducerClock, pickerCellProducerFamilies, pickerCellProducerValue, pickerCellProducerViewport
} from './picker-cell-producer-cases.ts';

/** Creates a normal picker owner with a value-producing callback and fixed dates. */
async function mount(page, family) {
  const version = await page.evaluate(({ family, value, clock, clockFormat }) => {
    window.disposePickerCellProducer?.();
    const { keyFor, outputFor, observe } = window.pickerCellProbe;
    const { React, ReactDOM, dayjs, antd } = window;
    const h = React.createElement;
    const Component = {
      date: antd.DatePicker, 'date-range': antd.DatePicker.RangePicker, datetime: antd.DatePicker,
      time: antd.TimePicker, 'time-range': antd.TimePicker.RangePicker, 'date-clock': antd.DatePicker
    }[family];
    const isClock = family === 'time' || family === 'time-range' || family === 'date-clock';
    const range = family.endsWith('range');
    const selected = dayjs(value);
    const end = family === 'time-range' ? selected.add(2, 'hour') : selected.add(8, 'day');
    const defaultValue = range ? [selected, end] : selected;
    const records = {};
    const changes = [];
    window.readPickerCellProducer = () => ({ records, changes });

    /** Returns the authored value while leaving the outer cell in charge of selection. */
    function cellRender(current, info) {
      const date = dayjs.isDayjs(current);
      const key = keyFor(info.type, info.subType, date ? current.format('YYYY-MM-DD') : current);
      records[key] = observe(date ? current.format('YYYY-MM-DDTHH:mm:ss.SSS') : current, info);
      switch (outputFor(key)) {
        case 'zero': return 0;
        case 'false': return false;
        case 'empty': return undefined;
        case 'wrap':
          return [h('em', { key: 'marker', 'data-produced-cell': '' }, 'Cell '),
            [React.cloneElement(info.originNode, { key: 'origin' })], [' / ', 0]];
        default: return info.originNode;
      }
    }

    const root = ReactDOM.createRoot(document.querySelector('#mount'));
    const showTime = family === 'datetime' ? { ...clock, disabledTime: () => ({ disabledHours: () => [17] }) } : undefined;
    const format = isClock ? 'HH:mm' : family === 'datetime' ? 'YYYY-MM-DD ' + clockFormat : 'YYYY-MM-DD';
    ReactDOM.flushSync(() => root.render(h(antd.ConfigProvider, { theme: { token: { motion: false } } },
      h('section', { id: 'cell-producer-field' }, h(Component, {
        defaultValue, format, needConfirm: family !== 'date', showNow: false,
        ...(showTime ? { showTime } : {}),
        ...(family === 'date-clock' ? { picker: 'time' } : {}),
        disabledDate: date => date.format('YYYY-MM-DD') === '2025-02-21',
        disabledTime: isClock ? () => ({ disabledHours: () => [17] }) : undefined,
        cellRender, onChange: (_value, text) => { changes.push(text); }
      })))));
    window.disposePickerCellProducer = () => root.unmount();
    return antd.version;
  }, {
    family, value: pickerCellProducerValue, clock: pickerCellClock, clockFormat: pickerCellClockFormat
  });
  assert.equal(version, antDesignReactReference.version);
}

/** Repeats the same scenarios inside the verified distribution in fresh browser pages. */
async function capture(browser, scripts) {
  const { locale, timeZone } = antDesignReactReference;
  const page = await browser.newPage({ viewport: pickerCellProducerViewport, locale, timezoneId: timeZone });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (['warning', 'error'].includes(message.type())) errors.push(message.text());
  });
  try {
    await page.clock.setFixedTime(pickerCellProducerClock);
    await page.setContent('<main id="mount"></main>');
    for (const content of scripts) await page.addScriptTag({ content });
    await page.addScriptTag({
      content: `window.pickerCellProbe = {
        keyFor: ${pickerCellKey}, outputFor: ${pickerCellOutput}, observe: ${pickerCellObservation}
      };`
    });
    const cases = [];
    for (const family of pickerCellProducerFamilies) {
      await mount(page, family);
      cases.push({ family, ...await observePickerCellProducer(page, family) });
    }
    assert.deepEqual(errors, []);
    return cases;
  }
  finally {
    await page.close();
  }
}

const output = process.argv[2];
assert.ok(output, 'Pass an output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const cases = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), cases);
  const reference = { ...antDesignReactReference, rcPicker: '1.12.2', repeat: 2,
    viewport: pickerCellProducerViewport, browser: browser.version() };
  const header = JSON.stringify(reference, null, 2).replaceAll('\n', '\n  ');
  const rows = cases.map(item => '    ' + JSON.stringify(item)).join(',\n');
  writeFileSync(output, '{\n  "reference": ' + header + ',\n  "cases": [\n' + rows + '\n  ]\n}\n');
}
finally {
  await browser.close();
}
