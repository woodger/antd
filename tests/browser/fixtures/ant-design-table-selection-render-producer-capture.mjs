// Records selection render callbacks and interaction with their original inputs.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  observeSelectionProducer, selectionProducerHeader, selectionProducerProfiles, selectionProducerRows,
  selectionProducerViewport
} from '../table-selection-render-producer-driver.ts';

/** Mounts the verified Ant Design Table with authored values around its own selection controls. */
async function mount(page, profile) {
  const version = await page.evaluate(({ profile, dataSource, headerLabel }) => {
    const { React, ReactDOM, antd } = window;
    const h = React.createElement;
    const events = [];
    const output = document.querySelector('[data-selection-producer-events]');
    const virtual = profile === 'virtual-tree';
    const nested = profile === 'tree' || virtual;

    /** Records the relative order and values of each selection callback. */
    function record(...event) {
      events.push(event);
      output.textContent = JSON.stringify(events);
    }

    const rowSelection = {
      type: profile === 'radio' ? 'radio' : 'checkbox',
      checkStrictly: !nested,
      hideSelectAll: nested,
      columnWidth: 166,
      /** Includes the original checkbox, a number, or an intentionally empty header. */
      columnTitle(checkbox) {
        if (profile === 'empty') return null;
        if (profile === 'radio') return checkbox ? 'Unexpected checkbox' : 0;
        return [h('strong', { key: 'label' }, 'Page'),
          [' ', 0, React.cloneElement(checkbox, { key: 'checkbox' })]];
      },
      /** Wraps the actual input alongside the supplied current index and selection state. */
      renderCell(checked, row, index, origin) {
        if (row.key === 'hidden') return null;
        if (row.key === 'zero') return 0;
        if (row.key === 'false') return false;
        return [h('em', { key: 'label' }, 'Row'),
          [' ', `${row.key}/${index}/${Number(checked)}`, React.cloneElement(origin, { key: 'origin' })]];
      },
      getCheckboxProps: row => ({
        'aria-label': `Choose ${row.key}`,
        disabled: row.disabled,
        onChange: event => record('input', row.key, event.target.checked)
      }),
      getTitleCheckboxProps: () => ({
        'aria-label': headerLabel,
        onChange: event => record('header', event.target.checked)
      }),
      onSelect: (row, checked) => record('select', row.key, checked),
      onChange: (keys, rows, { type }) => record('change', type, keys, rows.map(row => row.key)),
      onCell: (_row, index) => ({ 'data-selection-producer': index })
    };
    const columns = [antd.Table.SELECTION_COLUMN, { key: 'key', title: 'Name', dataIndex: 'key' }];
    const root = ReactDOM.createRoot(document.getElementById('mount'));
    ReactDOM.flushSync(() => root.render(h(antd.ConfigProvider, { theme: { token: { motion: false } } },
      h(antd.Table, {
        dataSource, columns, rowSelection, virtual, size: 'small', pagination: false,
        expandable: { defaultExpandAllRows: true },
        scroll: virtual ? { x: 480, y: 330 } : undefined,
        onRow: row => ({ onClick: () => record('row', row.key) })
      }))));
    return antd.version;
  }, { profile, dataSource: selectionProducerRows[profile], headerLabel: selectionProducerHeader });
  assert.equal(version, antDesignReactReference.version);
}

/** Starts each profile in a fresh browser document with no selection history. */
async function capture(browser, scripts) {
  const cases = [];
  for (const profile of selectionProducerProfiles) {
    const { locale, timeZone } = antDesignReactReference;
    const page = await browser.newPage({ viewport: selectionProducerViewport, locale, timezoneId: timeZone });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) errors.push(message.text());
    });
    try {
      await page.setContent('<section id="table-selection-render-producer"><div id="mount"></div>'
        + '<output data-selection-producer-events>[]</output></section>');
      for (const content of scripts) await page.addScriptTag({ content });
      await mount(page, profile);
      const frames = await observeSelectionProducer(page, profile);
      assert.deepEqual(errors, []);
      cases.push({ profile, frames });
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
    viewport: selectionProducerViewport, browser: browser.version() };
  const metadata = JSON.stringify(reference, null, 2).replaceAll('\n', '\n  ');
  const rows = cases.map(item => '    ' + JSON.stringify(item)).join(',\n');
  writeFileSync(output, '{\n  "reference": ' + metadata + ',\n  "cases": [\n' + rows + '\n  ]\n}\n');
}
finally {
  await browser.close();
}
