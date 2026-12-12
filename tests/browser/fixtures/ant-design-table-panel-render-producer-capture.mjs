// Records computed Table panels from the verified Ant Design React distribution.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  observeTablePanelProducer, tablePanelProducerPageSizes, tablePanelProducerProfiles,
  tablePanelProducerRows, tablePanelProducerViewport
} from '../table-panel-render-producer-driver.ts';

/** Mounts all three render callbacks under the same sorting, filtering and page owner. */
async function mount(page, profile) {
  const version = await page.evaluate(({ profile, rows, pageSize }) => {
    const { React, ReactDOM, antd } = window;
    const h = React.createElement;
    const virtual = profile === 'bottom';
    const scroll = profile === 'inline' ? undefined : { x: 480, y: virtual ? 120 : 190 };
    const { Summary } = antd.Table;
    const theme = { token: { motion: false } };

    /** Uses the processed page keys and a numeric result for an empty page. */
    function title(data) {
      if (!data.length) {
        return 0;
      }
      const keys = data.map(row => row.key).join(',');
      return [h('strong', { key: 'label' }, 'Page'), [' ', keys, ' / ', 0, false]];
    }

    /** Returns a false child in a nonempty result and no content on an empty page. */
    function footer(data) {
      return data.length ? ['Count ', [data.length, false]] : null;
    }

    /** Returns the actual fixed Summary element used by rc-table to choose a band. */
    function summary(data) {
      if (!data.length) {
        return null;
      }

      const keys = data.map(row => row.key).join(',');
      const sum = data.reduce((total, row) => total + row.score, 0);
      return h(Summary, { fixed: profile === 'inline' ? undefined : profile },
        h(Summary.Row, { 'data-summary-keys': keys },
          h(Summary.Cell, { index: 0, colSpan: 2 }, 'Total ' + sum)),
        h(Summary.Row, null,
          h(Summary.Cell, { index: 0, colSpan: 2 }, h('input', { 'aria-label': 'Summary draft' }))));
    }

    /** Applies data changes from the owner while keeping the same Table mounted. */
    function Owner() {
      const [sorted, setSorted] = React.useState(false);
      const [filtered, setFiltered] = React.useState(false);
      const [empty, setEmpty] = React.useState(false);
      const [changes, setChanges] = React.useState([]);
      const columns = [
        { key: 'key', title: 'Key', dataIndex: 'key', width: 200 },
        {
          key: 'score', title: 'Score', dataIndex: 'score', width: 280, showSorterTooltip: false,
          sorter: (left, right) => left.score - right.score,
          sortOrder: sorted ? 'ascend' : null,
          filters: [{ text: 'Even', value: 'even' }],
          filteredValue: filtered ? ['even'] : null,
          onFilter: (_value, row) => row.key % 2 === 0
        }
      ];
      return h(React.Fragment, null,
        h('button', { type: 'button', onClick: () => setSorted(true) }, 'Sort scores'),
        h('button', { type: 'button', onClick: () => setFiltered(true) }, 'Keep even keys'),
        h('button', { type: 'button', onClick: () => setEmpty(true) }, 'Clear rows'),
        h(antd.ConfigProvider, { theme }, h(antd.Table, {
          dataSource: empty ? [] : rows, columns, title, footer, summary, virtual, scroll, size: 'small',
          pagination: { pageSize, showSizeChanger: false },
          onChange: (page, _filters, _sorter, extra) => setChanges(previous => [...previous, [extra.action, page.current]])
        })),
        h('output', { 'data-panel-producer-events': '' }, JSON.stringify(changes)));
    }

    const root = ReactDOM.createRoot(document.getElementById('table-panel-render-producer'));
    ReactDOM.flushSync(() => root.render(h(Owner)));
    return antd.version;
  }, { profile, rows: tablePanelProducerRows, pageSize: tablePanelProducerPageSizes[profile] });
  assert.equal(version, antDesignReactReference.version);
}

/** Runs each panel and summary profile without shared viewport or page state. */
async function capture(browser, scripts) {
  const cases = [];
  for (const profile of tablePanelProducerProfiles) {
    const { locale, timeZone } = antDesignReactReference;
    const page = await browser.newPage({ viewport: tablePanelProducerViewport, locale, timezoneId: timeZone });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) errors.push(message.text());
    });
    try {
      await page.setContent('<section id="table-panel-render-producer" style="width:560px"></section>');
      for (const content of scripts) await page.addScriptTag({ content });
      await mount(page, profile);
      const frames = await observeTablePanelProducer(page);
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
    viewport: tablePanelProducerViewport, browser: browser.version() };
  const metadata = JSON.stringify(reference, null, 2).replaceAll('\n', '\n  ');
  const rows = cases.map(item => '    ' + JSON.stringify(item)).join(',\n');
  writeFileSync(output, '{\n  "reference": ' + metadata + ',\n  "cases": [\n' + rows + '\n  ]\n}\n');
}
finally {
  await browser.close();
}
