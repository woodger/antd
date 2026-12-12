// Measures paging glyphs and draft identity in the verified React distribution.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  observePaginationIcons, paginationIconOptions, paginationIconProfiles, paginationIconRecords,
  paginationIconTheme, transferIconPagination
} from '../pagination/pagination-icon-prefix-driver.ts';

const viewport = { width: 1180, height: 750 };

/** Mounts standalone and delegated pagers under the same nested icon providers. */
async function mount(page, scripts, profile) {
  await page.setContent('<div id="mount"></div>');
  for (const content of scripts) await page.addScriptTag({ content });

  const version = await page.evaluate(({ profile, options, records, theme, transfer }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useState } = React;
    const { ConfigProvider, Pagination, Table, Transfer } = antd;
    const simple = h(Pagination, { ...options, simple: true });
    const columns = [{ key: 'title', title: 'Title', dataIndex: 'title' }];

    /** Provides the same container selectors for each consumer and config boundary. */
    function field(name, child) {
      return h('section', { id: `pager-${name}` }, child);
    }

    /** Replaces the four navigation glyphs with caller-owned marks. */
    function authored(_page, type, original) {
      return type === 'page' ? original : h('span', { 'data-pager-authored': type,
        className: `own-${type}` }, '+');
    }

    /** Records only the primary pager's page changes. */
    function Fixture() {
      const [iconPrefix, update] = useState('glyph');
      const [events, add] = useState([]);
      const prefixCls = profile.id === 'local' ? profile.prefix : undefined;
      return h('main', { 'data-pager-icon-prefix-value': iconPrefix },
        h('input', { id: 'pager-icon-prefix-value', 'aria-label': 'Pagination icon prefix',
          defaultValue: 'glyph', onInput: event => update(event.currentTarget.value) }),
        h('output', { id: 'pager-icon-events' }, events.join('|')),
        h(ConfigProvider, { theme }, field('outside', simple),
          h(ConfigProvider, { iconPrefixCls: iconPrefix, prefixCls: profile.rootPrefix,
            direction: profile.direction },
            field('primary', h(Pagination, { ...options, prefixCls,
              showQuickJumper: { goButton: true },
              onChange: (page, size) => add(previous => [...previous, `${page}/${size}`]) })),
            h(ConfigProvider, { iconPrefixCls: '' }, field('inherit', simple)),
            h(ConfigProvider, { iconPrefixCls: 'local' }, field('local', simple)),
            h(ConfigProvider, { iconPrefixCls: 'anticon' }, field('reset', simple)),
            field('authored', h(Pagination, { ...options, itemRender: authored })),
            field('table', h(Table, { columns, dataSource: records.slice(0, 2), pagination: options })),
            field('transfer', h(Transfer, { dataSource: records, render: row => row.title,
              pagination: transfer })))));
    }

    const root = ReactDOM.createRoot(document.getElementById('mount'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, { profile, options: paginationIconOptions, records: paginationIconRecords,
    theme: paginationIconTheme, transfer: transferIconPagination });
  assert.equal(version, antDesignReactReference.version);
}

/** Captures each profile in a fresh context and rejects page errors and warnings. */
async function capture(browser, scripts) {
  const { locale, timeZone: timezoneId } = antDesignReactReference;
  const cases = {};
  for (const profile of paginationIconProfiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId });
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) errors.push(message.text());
    });

    try {
      await mount(page, scripts, profile);
      cases[profile.id] = await observePaginationIcons(page, profile);
      assert.deepEqual(errors, [], profile.id);
    }
    catch (error) {
      throw new Error(profile.id, { cause: error });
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
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
  args: process.platform === 'linux' ? ['--enable-gpu', '--use-angle=vulkan'] : ['--enable-gpu']
});
try {
  const cases = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), cases);
  assert.deepEqual(cases.local, cases.canonical);
  const reference = { ...antDesignReactReference, viewport, repeat: 2, profiles: paginationIconProfiles };
  const directions = { ltr: cases.canonical, rtl: cases['provider-rtl'] };
  writeFileSync(output, JSON.stringify({ reference, directions }, null, 2) + '\n');
}
finally {
  await browser.close();
}
