// Compares Table header and filter portal glyphs against the verified Ant Design React build.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  observeTableIcons, tableIconFilters, tableIconProfiles, tableIconRows, tableIconTheme
} from '../table/table-icon-prefix-driver.ts';

const viewport = { width: 1040, height: 780 };

/** Mounts identical named scopes and uses an external container for the searchable filter. */
async function mount(page, scripts, profile) {
  await page.setContent('<main id="mount"></main>');
  for (const content of scripts) await page.addScriptTag({ content });

  const version = await page.evaluate(({ profile, rows, filters, theme }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useState } = React;
    const { ConfigProvider, Table } = antd;
    const portal = () => document.getElementById('table-icons-portal');
    const selection = { selections: true };
    const nameColumn = {
      key: 'name', title: 'Name', dataIndex: 'name', sorter: (a, b) => a.name.localeCompare(b.name),
      filters, filterSearch: true, onFilter: (value, row) => row.key === value
    };
    const authored = {
      key: 'authored', title: 'Authored', sorter: () => 0, filters, onFilter: () => true,
      sortIcon: () => h('span', { 'data-authored-icon': 'sort', className: 'own-sort' }, '+'),
      filterIcon: () => h('span', { 'data-authored-icon': 'filter', className: 'own-filter' }, '+')
    };

    /** Supplies a stable Table with an optional local owner prefix and callback. */
    function field(name, onChange) {
      const prefixCls = profile.id === 'local' && name !== 'outside' ? profile.tablePrefix : undefined;
      return h('section', { id: `table-icons-${name}` }, h(Table, {
        prefixCls, dataSource: rows, columns: onChange ? [nameColumn, authored] : [nameColumn],
        pagination: false, showSorterTooltip: false, rowSelection: selection,
        getPopupContainer: portal, onChange
      }));
    }

    /** Preserves all fields and records only the initiated sorting or filtering action. */
    function Fixture() {
      const [namespace, setNamespace] = useState('glyph');
      const [events, setEvents] = useState([]);
      return h('div', { 'data-table-icon-prefix-value': namespace },
        h('input', { id: 'table-icon-prefix-value', 'aria-label': 'Table icon prefix', defaultValue: 'glyph',
          onInput: event => setNamespace(event.currentTarget.value) }),
        h('div', { id: 'table-icons-portal' }),
        h('output', { id: 'table-icons-events' }, events.join('|')),
        h(ConfigProvider, { theme }, field('outside'),
          h(ConfigProvider, { iconPrefixCls: namespace, prefixCls: profile.componentPrefix },
            field('primary', (_pagination, _filters, _sorter, info) =>
              setEvents(log => [...log, info.action])),
            h(ConfigProvider, { iconPrefixCls: '' }, field('inherit')),
            h(ConfigProvider, { iconPrefixCls: 'local' }, field('local')),
            h(ConfigProvider, { iconPrefixCls: 'anticon' }, field('reset')))));
    }

    const root = ReactDOM.createRoot(document.getElementById('mount'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, { profile, rows: tableIconRows, filters: tableIconFilters, theme: tableIconTheme });
  assert.equal(version, antDesignReactReference.version);
}

/** Repeats each profile in a new page and verifies that the comparison has no page errors. */
async function capture(browser, scripts) {
  const { locale, timeZone: timezoneId } = antDesignReactReference;
  const cases = {};
  for (const profile of tableIconProfiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId });
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) errors.push(message.text());
    });

    try {
      await mount(page, scripts, profile);
      cases[profile.id] = await observeTableIcons(page, profile);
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
  // All three component namespaces produced the same measurements on both runs.
  const observation = cases.canonical;
  for (const profile of tableIconProfiles) {
    assert.deepEqual(cases[profile.id], observation, profile.id);
  }
  const reference = { ...antDesignReactReference, viewport, repeat: 2, profiles: tableIconProfiles };
  writeFileSync(output, JSON.stringify({ reference, observation }, null, 2) + '\n');
}
finally {
  await browser.close();
}
