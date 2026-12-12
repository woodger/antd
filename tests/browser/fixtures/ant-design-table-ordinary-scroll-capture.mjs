// Measures which scroll container moves when the public ref targets an ordinary Table row.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  ordinaryScrollCases, ordinaryScrollObservation, ordinaryScrollProfiles, ordinaryScrollRows
} from '../table/table-ordinary-scroll-driver.ts';

const rootId = 'ordinary-scroll-source';
const viewport = { width: 1060, height: 680 };

/** Mounts the same table records and surrounding containers against the verified React build. */
async function mount(page, scripts, settings) {
  await page.setContent(`<!doctype html><body style="margin: 0;"><main id="${rootId}"></main></body>`);
  for (const content of scripts) await page.addScriptTag({ content });
  const version = await page.evaluate(({ id, settings, rows }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useRef } = React;
    const columns = [{ key: 'name', title: 'Name', dataIndex: 'label' }];

    /** Puts spacers in the same scroll area as the table to exercise both viewports. */
    function Fixture() {
      const table = useRef(null);
      const outer = settings.clip === 'ancestor';
      const { before, after } = settings.space ?? {};
      const styles = settings.contentStyle ? { content: settings.contentStyle } : undefined;

      /** Calls the public row address with neither browser scrolling nor focus in the owner. */
      function requestScroll() {
        table.current.scrollTo(settings.target);
      }

      return h(antd.ConfigProvider, { theme: { token: { motion: false } } },
        h('button', {
          type: 'button', style: { display: 'block', height: 32 }, onClick: requestScroll
        }, 'Scroll to record'),
        h('div', {
          'data-outer-scroll': outer || undefined,
          style: outer ? { height: 181, overflow: 'auto' } : undefined
        }, before && h('div', { style: { height: before } }), h(antd.Table, {
          ref: table, dataSource: rows, columns, styles, rowKey: 'key',
          pagination: false, scroll: settings.scroll
        }), after && h('div', { style: { height: after } })));
    }

    ReactDOM.flushSync(() => ReactDOM.createRoot(document.getElementById(id)).render(h(Fixture)));
    return antd.version;
  }, { id: rootId, settings, rows: ordinaryScrollRows(settings.short) });
  assert.equal(version, antDesignReactReference.version);
}

/** Records observable row alignment and scroll ownership before and after the request. */
async function capture(browser, scripts) {
  const { locale, timeZone: timezoneId } = antDesignReactReference;
  const cases = {};
  for (const profile of ordinaryScrollProfiles) {
    const settings = ordinaryScrollCases[profile];
    const page = await browser.newPage({ viewport, locale, timezoneId });
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['error', 'warning'].includes(message.type())) errors.push(message.text());
    });
    try {
      await mount(page, scripts, settings);
      const { key, clip, edge, measureBody } = settings;
      const observation = { rootId, key, clip, edge, measureBody };
      const before = await page.evaluate(ordinaryScrollObservation, observation);
      await page.getByRole('button', { name: 'Scroll to record', exact: true }).click();
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
      const after = await page.evaluate(ordinaryScrollObservation, observation);
      assert.deepEqual(errors, [], profile);
      cases[profile] = { before, after };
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
