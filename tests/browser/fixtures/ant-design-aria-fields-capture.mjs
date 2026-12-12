// Captures ARIA ownership and keyboard sorting against the verified Ant Design 6.6.8 UMD.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import { readReportFields, reportFields, reportRows } from './aria-fields.ts';

/** Renders through public component props, keeping the root mounted when the locale changes. */
function renderReport({ updated, fields, rows }) {
  const h = React.createElement;
  const { details, items, heading, row, cell } = fields;
  const locale = updated ? { global: { sortable: 'Can sort' } } : undefined;
  const columns = [{
    key: 'score', title: 'Score', dataIndex: 'score',
    sorter: (left, right) => left.score - right.score,
    onHeaderCell: () => ({ ...heading, 'aria-description': 'Local hint', 'aria-sort': 'other' }),
    onCell: () => cell
  }, {
    key: 'id', title: 'ID', dataIndex: 'key',
    onHeaderCell: () => ({ 'aria-description': 'Stable ID', 'aria-sort': 'none' })
  }];
  window.root ??= ReactDOM.createRoot(document.querySelector('main'));
  ReactDOM.flushSync(() => window.root.render(
    h(antd.ConfigProvider, { locale, theme: { token: { motion: false } } },
      h(antd.Breadcrumb, { ...details, items }),
      h(antd.Tag.CheckableTagGroup, { ...details, role: 'group', options: ['One'] }),
      h(antd.Tag, { ...details, id: 'draft-tag' }, 'Draft'),
      h(antd.Tag.CheckableTag, { ...details, id: 'draft-check', checked: false }, 'Check'),
      h(antd.Drawer, { ...details, 'aria-label': 'Details', getContainer: false, forceRender: true }),
      h(antd.Table, {
        ...details, id: 'report', role: 'grid', columns, dataSource: rows,
        onHeaderRow: () => updated ? {} : { 'aria-rowindextext': 'Headings', 'aria-rowindex': 1 },
        onRow: record => record.key === 1 ? row : {},
        scroll: { y: 100 }, pagination: false, showSorterTooltip: false,
        components: { header: { table: 'table' } }
      })
    )
  ));
}

/** Checks the initial header, each keyboard sort state, and a live provider update. */
async function capture(browser, scripts) {
  const { locale, timeZone: timezoneId, version } = antDesignReactReference;
  const page = await browser.newPage({ locale, timezoneId });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (['warning', 'error'].includes(message.type())) errors.push(message.text());
  });

  try {
    await page.setContent('<!doctype html><main></main>');
    for (const content of scripts) await page.addScriptTag({ content });
    assert.equal(await page.evaluate(() => antd.version), version);
    await page.evaluate(renderReport, { updated: false, fields: reportFields(false), rows: reportRows });
    const initial = await page.evaluate(readReportFields);

    const heading = page.locator('#report thead th').first();
    const orders = [];
    for (let step = 0; step < 3; step++) {
      await heading.press('Enter');
      orders.push(await heading.getAttribute('aria-sort'));
    }

    await page.evaluate(renderReport, { updated: true, fields: reportFields(true), rows: reportRows });
    const updated = await page.evaluate(readReportFields);
    assert.deepEqual(errors, []);
    return { initial, orders, updated };
  }
  finally {
    await page.close();
  }
}

const output = process.argv[2];
assert.ok(output, 'Pass the reference output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const observed = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), observed);
  const reference = { ...antDesignReactReference, browser: browser.version(), repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, ...observed }, null, 2) + '\n');
}
finally {
  await browser.close();
}
