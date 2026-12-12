// Captures the published Table render callback and the cells produced around it.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  observeTableCellProducer, tableProducerRows, tableProducerViewport, tableProducerWidth
} from '../table-cell-render-producer-driver.ts';

/** Supplies the same array, nested dataIndex, and pagination to the verified React build. */
async function mount(page, virtual) {
  const version = await page.evaluate(({ virtual, dataSource }) => {
    const { React, ReactDOM, antd } = window;
    const h = React.createElement;
    const columns = [
      {
        key: 'score', title: 'Score', width: 200, fixed: 'start', ellipsis: true,
        dataIndex: ['metrics', 'scores', 0],
        /** Distinguishes raw values and combines the null result with an authored field. */
        render(value, row, index) {
          if (value === null) {
            const label = h('strong', { key: 'fragment', 'data-producer-fragment': '' }, 'Null');
            const draft = h('input', { key: 'draft', 'aria-label': 'Score draft', size: 6 });
            return [label, ['/', index, false, draft]];
          }
          if (typeof value === 'number' || value === false) {
            return value;
          }
          return `missing/${row.key}/${index}`;
        },
        onCell: (row, index) => ({
          'data-producer-column': 'score', 'data-producer-index': index,
          title: row.key === 'missing' ? '' : undefined
        })
      },
      {
        key: 'record', title: 'Record', width: 360,
        /** Proves reference identity when dataIndex is omitted. */
        render(value, row, index) {
          return value === row ? `${row.key}/${index}` : 'Unexpected record';
        },
        onCell: (_row, index) => ({ 'data-producer-column': 'record', 'data-producer-index': index })
      }
    ];
    const root = ReactDOM.createRoot(document.getElementById('table-cell-render-producer'));
    ReactDOM.flushSync(() => root.render(h(antd.ConfigProvider, { theme: { token: { motion: false } } },
      h(antd.Table, {
        dataSource, columns, virtual, expandable: { defaultExpandAllRows: true },
        pagination: { pageSize: 2 }, scroll: virtual ? { x: 560, y: 280 } : { x: 560 }
      }))));
    return antd.version;
  }, { virtual, dataSource: tableProducerRows });
  assert.equal(version, antDesignReactReference.version);
}

/** Captures each mode from a fresh page, including a return to the expanded first page. */
async function capture(browser, scripts) {
  const cases = [];
  for (const virtual of [false, true]) {
    const { locale, timeZone } = antDesignReactReference;
    const page = await browser.newPage({ viewport: tableProducerViewport, locale, timezoneId: timeZone });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) errors.push(message.text());
    });
    try {
      await page.setContent(`<section id="table-cell-render-producer" style="width:${tableProducerWidth}px"></section>`);
      for (const content of scripts) await page.addScriptTag({ content });
      await mount(page, virtual);
      const frames = await observeTableCellProducer(page);
      assert.deepEqual(errors, []);
      cases.push({ virtual, frames });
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
  const reference = { ...antDesignReactReference, tableVersion: '1.11.1', repeat: 2,
    viewport: tableProducerViewport, browser: browser.version() };
  const metadata = JSON.stringify(reference, null, 2).replaceAll('\n', '\n  ');
  const rows = cases.map(item => '    ' + JSON.stringify(item)).join(',\n');
  writeFileSync(output, '{\n  "reference": ' + metadata + ',\n  "cases": [\n' + rows + '\n  ]\n}\n');
}
finally {
  await browser.close();
}
