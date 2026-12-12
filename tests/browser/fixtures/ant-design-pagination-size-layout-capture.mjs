// Captures the width of the built-in Pagination size changer against the verified release.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  paginationSizeLayoutCases, readPaginationSizeLayoutFrame, snapshotPaginationSizeLayout
} from '../pagination/pagination-size-layout-driver.ts';

const { version, locale, timeZone } = antDesignReactReference;
const viewport = { width: 1280, height: 900 };

/** Applies each sample through public Pagination and Select props. */
async function renderPagination(page, sample) {
  const actualVersion = await page.evaluate(sample => {
    const { React, ReactDOM, antd } = window;
    const h = React.createElement;
    const root = window.paginationLayoutOwner ??=
      ReactDOM.createRoot(document.getElementById('pagination-size-layout'));
    const theme = { token: { motion: false } };

    function Owner() {
      const [current, setCurrent] = React.useState(3);
      const [pageSize, setPageSize] = React.useState(sample.pageSize ?? 10);
      const [updated, setUpdated] = React.useState(false);
      const [events, setEvents] = React.useState([]);
      const options = updated ? sample.updatedOptions : sample.options;
      const record = (kind, page, size) => setEvents(previous => [...previous, [kind, page, size]]);

      return h(antd.ConfigProvider, { theme, direction: sample.direction ?? 'ltr' },
        h(antd.Pagination, {
          total: 500, current, pageSize, size: sample.size,
          locale: { items_per_page: sample.itemsPerPage ?? '/ page' },
          onShowSizeChange: (page, size) => record('size', page, size),
          onChange: (page, size) => {
            setCurrent(page);
            setPageSize(size);
            record('change', page, size);
          },
          showSizeChanger: {
            ...(options && { options }),
            ...(sample.selectWidth !== undefined && { style: { width: sample.selectWidth } }),
            ...(sample.updatedOptions ? {
              popupMatchSelectWidth: true, showSearch: { optionFilterProp: 'label' }
            } : {})
          }
        }),
        h('button', { id: 'pagination-size-label', type: 'button', onClick: () => setUpdated(true) },
          'Update labels'),
        h('output', { id: 'pagination-layout-events' }, JSON.stringify(events)));
    }

    ReactDOM.flushSync(() => root.render(h(Owner, { key: sample.id })));
    return antd.version;
  }, sample);
  assert.equal(actualVersion, version);
}

/** Waits for the popup to match the current anchor on the next layout pass. */
async function measureOpen(page) {
  await page.waitForFunction(() => {
    const anchor = document.querySelector('#pagination-size-layout .ant-select');
    const popup = document.querySelector('.ant-select-dropdown:not(.ant-select-dropdown-hidden)');
    if (!anchor || !popup) return false;

    const width = anchor.getBoundingClientRect().width;
    return Math.abs(popup.getBoundingClientRect().width - width) <= .5;
  });
  return readPaginationSizeLayoutFrame(page);
}

/** Replaces the selected caption while a search draft keeps the Select open. */
async function captureLiveEdit(page) {
  const editor = page.getByRole('combobox');
  await editor.click();
  await editor.fill('en');
  const opened = await measureOpen(page);

  await page.locator('#pagination-size-label').dispatchEvent('click');
  await page.locator('.ant-select-dropdown .ant-select-item-option-content')
    .filter({ hasText: 'Twenty entries on every page' }).waitFor();
  const updated = await measureOpen(page);

  await page.locator('.ant-select-dropdown .ant-select-item-option-content')
    .filter({ hasText: 'Twenty entries on every page' }).click();
  await page.locator('.ant-select-dropdown:not(.ant-select-dropdown-hidden)').waitFor({ state: 'hidden' });
  const chosen = await readPaginationSizeLayoutFrame(page);
  return { opened, updated, chosen };
}

/** Records the raw geometry and rejects diagnostics from the captured source. */
async function capture(browser, scripts) {
  const page = await browser.newPage({ viewport, locale, timezoneId: timeZone });
  const diagnostics = [];
  page.on('pageerror', error => diagnostics.push(error.message));
  page.on('console', event => {
    if (event.type() === 'error' || event.type() === 'warning') diagnostics.push(event.text());
  });
  try {
    await page.setContent('<section id="pagination-size-layout"></section>');
    for (const content of scripts) await page.addScriptTag({ content });

    const cases = [];
    for (const sample of paginationSizeLayoutCases) {
      await renderPagination(page, sample);
      const initial = await page.evaluate(snapshotPaginationSizeLayout);
      const edit = sample.updatedOptions ? await captureLiveEdit(page) : undefined;
      cases.push({ id: sample.id, initial, edit });
    }
    assert.deepEqual(diagnostics, []);
    return cases;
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
  const cases = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), cases);

  const reference = { ...antDesignReactReference, viewport, repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
