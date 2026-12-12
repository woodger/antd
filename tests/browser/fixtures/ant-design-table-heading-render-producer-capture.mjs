import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import {
  headingProducerRows, headingProducerViewport, observeHeadingProducer
} from '../table-heading-render-producer-driver.ts';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';

/** Mounts the pinned React Table with the original value-returning callback contracts. */
async function mount(page) {
  const version = await page.evaluate(dataSource => {
    const h = React.createElement;

    /** Formats the applied context of the group and leaf. Metadata calls can omit the context. */
    function describe({ sortColumns, filters }) {
      const order = sortColumns?.find(({ column }) => column.key === 'score')?.order;
      return `${order ?? '-'}/${filters?.score?.join(',') || '-'}`;
    }

    /** Provides controls with the live filter draft and its actions. */
    function renderPanel({ prefixCls, selectedKeys, setSelectedKeys, visible, filters,
      confirm, clearFilters, close }) {
      const state = [prefixCls, selectedKeys.join(',') || '-', filters?.length, Number(visible)];
      return [
        h('button', { key: 'high', type: 'button', onClick: () => setSelectedKeys(['high']) }, 'Choose high'),
        h('button', { key: 'low', type: 'button', onClick: () => setSelectedKeys(['low']) }, 'Choose low'),
        h('button', { key: 'apply', type: 'button', onClick: () => confirm({ closeDropdown: false }) }, 'Apply here'),
        h('button', { key: 'discard', type: 'button', onClick: close }, 'Discard draft'),
        h('button', { key: 'clear', type: 'button',
          onClick: () => clearFilters({ confirm: true, closeDropdown: true }) }, 'Clear filter'),
        [' ', state.join('/'), false]
      ];
    }

    /** React owns the applied state and reports callback order in the host output. */
    function Owner() {
      const [events, setEvents] = React.useState([]);
      const record = (...event) => setEvents(previous => [...previous, event]);
      const columns = [{
        key: 'group',
        title: info => `Group ${describe(info)}`,
        onHeaderCell: () => ({ id: 'producer-group-heading' }),
        children: [{
          key: 'score', dataIndex: 'score',
          title: info => info.sortColumns?.some(({ order }) => order === 'descend')
            ? `Score ${describe(info)}`
            : [h('strong', { key: 'label', 'data-produced-heading-label': '' }, 'Score'),
              [' ', describe(info), h('input', { key: 'draft', 'aria-label': 'Heading draft' }), false]],
          onHeaderCell: () => ({ id: 'producer-score-heading' }),
          sorter: (left, right) => left.score - right.score,
          sortIcon: ({ sortOrder }) => {
            if (sortOrder === 'descend') return null;
            return sortOrder === 'ascend' ? [h('strong', { key: 'up' }, 'Up'), ['1', false]] : 0;
          },
          filters: [{ text: 'High', value: 'high' }, { text: 'Low', value: 'low' }],
          onFilter: (key, row) => key === (row.score >= 5 ? 'high' : 'low'),
          filterIcon: active => active ? h('strong', null, 'Active') : 0,
          filterDropdown: renderPanel,
          filterDropdownProps: {
            onOpenChange: open => record('open', open),
            popupRender: origin => [h('strong', { key: 'label', 'data-produced-popup-label': '' },
              'Score options'), [h(React.Fragment, { key: 'panel' }, origin), false]]
          },
          ellipsis: true
        }, {
          key: 'zero', title: () => 0, ellipsis: true,
          onHeaderCell: () => ({ id: 'producer-zero-heading' })
        }]
      }];

      return h(React.Fragment, null,
        h(antd.ConfigProvider, { theme: { token: { motion: false } } }, h(antd.Table, {
          dataSource, columns, pagination: false, showSorterTooltip: false,
          onChange: (_, filters, sorter, { action, currentDataSource }) => {
            record(action, sorter.order ?? null, filters.score ?? [], currentDataSource.map(row => row.key));
          }
        })),
        h('output', { 'data-heading-producer-events': '' }, JSON.stringify(events)));
    }

    const root = ReactDOM.createRoot(document.getElementById('table-heading-render-producer'));
    ReactDOM.flushSync(() => root.render(h(Owner)));
    return antd.version;
  }, headingProducerRows);
  assert.equal(version, antDesignReactReference.version);
}

/** Uses a fresh document for each capture and checks for silent browser errors. */
async function capture(browser, scripts) {
  const { locale, timeZone } = antDesignReactReference;
  const page = await browser.newPage({ viewport: headingProducerViewport, locale, timezoneId: timeZone });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (['warning', 'error'].includes(message.type())) errors.push(message.text());
  });
  try {
    await page.setContent('<section id="table-heading-render-producer"></section>');
    for (const content of scripts) await page.addScriptTag({ content });
    await mount(page);
    const frames = await observeHeadingProducer(page);
    assert.deepEqual(errors, []);
    return frames;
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
  const frames = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), frames);
  const reference = { ...antDesignReactReference, tableVersion: '1.11.1', repeat: 2,
    viewport: headingProducerViewport, browser: browser.version() };
  const metadata = JSON.stringify(reference, null, 2).replaceAll('\n', '\n  ');
  const rows = frames.map(item => '    ' + JSON.stringify(item)).join(',\n');
  writeFileSync(output, '{\n  "reference": ' + metadata + ',\n  "frames": [\n' + rows + '\n  ]\n}\n');
}
finally {
  await browser.close();
}
