// Captures ref scrolling issued in the same owner action as a row insertion or expansion.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  pendingScrollFirstKey, pendingScrollLastKey, pendingScrollOffset, pendingScrollParent,
  pendingScrollPosition, pendingScrollProfiles, pendingScrollRows
} from '../table/table-virtual-pending-scroll-driver.ts';

const viewport = { width: 1060, height: 780 };
const rootId = 'pending-scroll-source';

/** Mounts a public Ant Design virtual Table and performs the app's update in one handler. */
async function mount(page, scripts, profile) {
  await page.setContent(`<!doctype html><main id="${rootId}"></main>`);
  for (const content of scripts) await page.addScriptTag({ content });
  const version = await page.evaluate(settings => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useRef, useState } = React;
    const { id, profile, initial, updated, firstKey, lastKey, parent, offset } = settings;
    const columns = [{ title: 'Name', dataIndex: 'label', key: 'name' }];

    /** Starts scrolling before React commits the new rows. */
    function Fixture() {
      const table = useRef(null);
      const [rows, setRows] = useState(initial);
      const [expanded, setExpanded] = useState([]);

      /** Issues the key request before the owner updates its records. */
      function update() {
        table.current.scrollTo({ key: firstKey, align: 'start', offset });
        if (profile === 'latest') table.current.scrollTo({ key: lastKey, align: 'start', offset });

        if (profile === 'expand') setExpanded([parent]);
        else setRows(updated);
      }

      return h(antd.ConfigProvider, { theme: { token: { motion: false } } },
        h('button', { type: 'button', onClick: update }, 'Request scroll and update rows'),
        h(antd.Table, {
          ref: table, dataSource: rows, columns, rowKey: 'key', pagination: false,
          virtual: true, scroll: { x: 520, y: 180 }, expandable: { expandedRowKeys: expanded }
        }));
    }

    ReactDOM.flushSync(() => ReactDOM.createRoot(document.getElementById(id)).render(h(Fixture)));
    return antd.version;
  }, {
    id: rootId, profile,
    initial: pendingScrollRows(profile), updated: pendingScrollRows(profile, true),
    firstKey: pendingScrollFirstKey, lastKey: pendingScrollLastKey,
    parent: pendingScrollParent, offset: pendingScrollOffset
  });
  assert.equal(version, antDesignReactReference.version);
}

/** Observes the row the owner requested, including when a second request supersedes the first. */
async function capture(browser, scripts) {
  const { locale, timeZone: timezoneId } = antDesignReactReference;
  const cases = {};
  for (const profile of pendingScrollProfiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId });
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['error', 'warning'].includes(message.type())) errors.push(message.text());
    });
    try {
      await mount(page, scripts, profile);
      const key = profile === 'latest' ? pendingScrollLastKey : pendingScrollFirstKey;
      const before = await page.evaluate(pendingScrollPosition, { rootId, key });
      await page.getByRole('button', { name: 'Request scroll and update rows', exact: true }).click();
      await page.locator(`[data-row-key="${key}"]`).waitFor();
      // The virtual list refines position after mounting and measuring the target row.
      await page.evaluate(() => new Promise(resolve =>
        requestAnimationFrame(() => requestAnimationFrame(resolve))));
      const after = await page.evaluate(pendingScrollPosition, { rootId, key });
      assert.deepEqual(errors, [], profile);
      cases[profile] = { key, before, after };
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
  const reference = { ...antDesignReactReference, browser: browser.version(), viewport, repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
