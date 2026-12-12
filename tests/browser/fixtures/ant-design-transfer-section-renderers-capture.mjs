// Снимает ветвление и взаимодействие списка с помощью проверенных React и Ant Design 6.6.8.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { runInContext } from 'node:vm';
import { chromium } from '@playwright/test';
import {
  observeTransferData, observeTransferSectionRenderers, readTransferSectionMarkup, readSearchLayout, searchLayoutProps,
  transferSectionFallbacks,
  transferSectionModes, transferSectionProfiles, transferSectionRecords, transferSectionSsrResults,
  transferSectionViewport
} from '../transfer/transfer-section-renderers-driver.ts';
import {
  antDesignReactReference, createAntDesignReactServerContext, loadAntDesignReactScripts
} from './ant-design-react-source.mjs';

/** Сверяет контекст и порядок вызовов для каждого значения, которое может заменить список. */
function captureServer() {
  const context = createAntDesignReactServerContext();
  const diagnostics = [];
  context.console = {
    ...console,
    error: (...args) => diagnostics.push(['error', args.map(String).join(' ')]),
    warn: (...args) => diagnostics.push(['warning', args.map(String).join(' ')])
  };
  const rendered = runInContext(`
    const h = React.createElement;
    const profiles = ${JSON.stringify(transferSectionProfiles)};
    const results = ${JSON.stringify(transferSectionSsrResults)};
    const records = ${JSON.stringify(transferSectionRecords)};
    const locale = { itemUnit: 'record', itemsUnit: 'records', notFoundContent: 'No records' };

    // Фиксирует порядок данных, подвала, счётчика и тела в одном разделе.
    function capture(profile, { mode, body: bodyValue, footer: footerValue }) {
      const calls = [];
      const paging = { pageSize: 1 };
      const showSearch = { defaultValue: 'Alpha' };
      const keys = items => items.map(item => item.key);
      const common = {
        dataSource: records, showSearch, pagination: paging, disabled: false, showSelectAll: false,
        render(item) {
          calls.push(['row', item.key]);
          return { label: item.title, value: item.title };
        },
        footer(list, { direction }) {
          calls.push(['footer', direction, list.direction, keys(list.dataSource), list.checkedKeys,
            !!list.pagination, typeof list.handleFilter, typeof list.handleClear]);
          return footerValue;
        }
      };

      // Проверяет типизированные данные тела и границу между API тела и списка.
      function list(info) {
        const rows = info.filteredRenderItems.map((row, index) =>
          [row.item === info.filteredItems[index], row.item.group, row.renderedText]);
        calls.push(['body', info.direction, keys(info.filteredItems), rows, info.selectedKeys,
          'checkedKeys' in info, 'handleFilter' in info, 'handleClear' in info]);
        return bodyValue;
      }

      // Счётчик является частью заголовка и использует текущее отфильтрованное выделение.
      function label({ selectedCount, totalCount }) {
        calls.push(['label', selectedCount, totalCount]);
        return totalCount;
      }

      const view = profile === 'rtl'
        ? h(antd.ConfigProvider, { direction: 'rtl' }, h(antd.Transfer, {
          ...common, locale, children: list, selectAllLabels: [label, label], selectedKeys: [0]
        }))
        : h(antd.Transfer.List, {
          ...common, ...locale, prefixCls: 'ant-transfer', direction: 'left', titleText: '', renderList: list,
          checkedKeys: [0], classNames: {}, styles: {}, selectAllLabel: label,
          handleFilter() {}, handleClear() {}, onItemSelect() {}, onItemSelectAll() {}, onScroll() {}
        });
      return { profile, mode, calls, body: ReactDOMServer.renderToStaticMarkup(view) };
    }

    JSON.stringify(profiles.flatMap(profile => results.map(result => capture(profile, result))));
  `, context);
  const search = runInContext(`
    const layout = ${JSON.stringify(searchLayoutProps)};
    const staticMarkup = ReactDOMServer.renderToStaticMarkup;
    [
      staticMarkup(h(antd.Transfer, { ...layout, showSearch: true })),
      staticMarkup(h(antd.Transfer, layout)),
      staticMarkup(h(antd.Transfer.Search))
    ];
  `, context);

  return {
    search: readSearchLayout(...search),
    samples: JSON.parse(rendered).map(({ body, ...sample }) => ({
      ...sample, markup: readTransferSectionMarkup(body)
    })),
    diagnostics
  };
}

/** Создаёт управляемое выделение и авторский контрол на каждой стороне опубликованного Transfer. */
async function mount(page, scripts, profile) {
  await page.setContent('<main id="mount"></main>');
  for (const content of scripts) {
    await page.addScriptTag({ content });
  }

  const version = await page.evaluate(({ profile, records, fallback, modes }) => {
    const { React, ReactDOM, antd } = window;
    const h = React.createElement;
    const theme = { token: { motion: false } };
    const locale = { itemUnit: 'record', itemsUnit: 'records', notFoundContent: 'No records' };
    const showSearch = { placeholder: 'Find records' };

    const identities = new Map();
    let calls = 0;

    /** Counts rowKey evaluations even when a new function produces the same keys. */
    function rowKey(record) {
      calls++;
      return record.key;
    }

    /** Replaces only the key extractor. */
    function alternateKey(record) {
      return rowKey(record);
    }

    /** Exposes the record identity through the label without modifying the record. */
    function render(record) {
      if (!identities.has(record)) identities.set(record, identities.size);
      return `${record.title}#${identities.get(record)}/${calls}`;
    }

    /** Changes list membership and order independently of the source data. */
    function DataOwner() {
      const [dataSource, setRows] = React.useState(records);
      const [targetKeys, setTargets] = React.useState(['t']);
      const [alternate, setAlternate] = React.useState(false);
      const [events, setEvents] = React.useState([]);

      return h(React.Fragment, null,
        h('button', { onClick: () => setTargets(['b', 't', 0]) }, 'Repartition'),
        h('button', { onClick: () => setTargets([0, 'b', 't']) }, 'Reorder'),
        h('button', { onClick: () => setRows(records.slice(1)) }, 'Replace'),
        h('button', { onClick: () => setAlternate(true) }, 'Rekey'),
        h(antd.Transfer, {
          dataSource, targetKeys, rowKey: alternate ? alternateKey : rowKey, render,
          onSelectChange: (source, target) => setEvents(previous => [...previous, [source, target]])
        }),
        h('output', { id: 'selection-events' }, JSON.stringify(events)));
    }

    /** Принимает предложения выбора и сохраняет экземпляр Transfer при смене результата. */
    function Owner() {
      const [mode, setMode] = React.useState('rich');
      const [checkedKeys, setCheckedKeys] = React.useState([0]);
      const [events, setEvents] = React.useState([]);
      const push = entry => setEvents(previous => [...previous, entry]);

      /** Связывает кнопку с выбором в текущих отфильтрованных записях. */
      function renderList(info) {
        if (mode !== 'rich') {
          return fallback[mode];
        }

        const visible = info.filteredRenderItems.map(row => `${row.item.group}:${row.renderedText}`);
        const summary = `Body ${info.direction}:${visible.join(',')}:${info.selectedKeys.join(',')}|`;
        const button = h('button', { key: 'choose', type: 'button', 'data-use-list-selection': '',
          onClick() {
            const row = info.filteredItems.find(item => !item.disabled);
            if (row) info.onItemSelect(row.key, !info.selectedKeys.includes(row.key));
          }
        }, 'Choose visible');
        return [summary, [button, false, 0]];
      }

      const common = {
        dataSource: records, showSearch, showSelectAll: false,
        render: item => ({ label: item.title, value: item.title }),
        footer: (list, { direction }) => mode === 'rich'
          ? [`Footer ${direction}:${list.dataSource.length}:${list.checkedKeys.join(',')}|`, [0]]
          : fallback[mode]
      };
      const transfer = profile === 'rtl'
        ? h(antd.Transfer, { ...common, targetKeys: ['t'], selectedKeys: checkedKeys,
          children: renderList, locale, onSearch: (side, query) => push(['search', side, query]),
          onSelectChange(source, target) {
            push(['selection', source, target]);
            setCheckedKeys([...source, ...target]);
          }
        })
        : h(antd.Transfer.List, { ...common, ...locale, prefixCls: 'ant-transfer', direction: 'left',
          titleText: '', checkedKeys, renderList, pagination: { pageSize: 1 }, classNames: {}, styles: {},
          handleFilter: event => push(['search', 'left', event.currentTarget.value]),
          handleClear: () => push(['search', 'left', '']),
          onItemSelect(key, selected, event, filtered) {
            push(['item', key, selected, event === undefined, filtered === undefined]);
            const next = selected ? [...checkedKeys, key] : checkedKeys.filter(value => value !== key);
            setCheckedKeys(next);
          }
        });

      return h('section', { id: 'transfer-section-renderers' },
        h('label', { htmlFor: 'transfer-section-mode' }, 'Renderer result'),
        h('select', { id: 'transfer-section-mode', value: mode,
          onChange: event => setMode(event.currentTarget.value) }, modes.map(choice =>
          h('option', { key: choice, value: choice }, choice))),
        h(antd.ConfigProvider, { theme, direction: profile === 'rtl' ? 'rtl' : 'ltr' }, transfer),
        h('output', { 'data-renderer-events': '' }, JSON.stringify(events)));
    }

    const root = ReactDOM.createRoot(document.getElementById('mount'));
    ReactDOM.flushSync(() => root.render(h(profile === 'data' ? DataOwner : Owner)));
    return antd.version;
  }, { profile, records: transferSectionRecords, fallback: transferSectionFallbacks,
    modes: transferSectionModes });
  assert.equal(version, antDesignReactReference.version);
}

/** Переключает рендеры без изменения исходной реализации и проверяет диагностику браузера. */
async function captureBrowser(browser, scripts, profile) {
  const { locale, timeZone } = antDesignReactReference;
  const page = await browser.newPage({
    viewport: transferSectionViewport, locale, timezoneId: timeZone
  });
  page.setDefaultTimeout(8000);
  const diagnostics = [];
  page.on('pageerror', error => diagnostics.push(error.message));
  page.on('console', message => {
    if (['error', 'warning'].includes(message.type())) diagnostics.push(message.text());
  });

  try {
    await mount(page, scripts, profile);
    const result = profile === 'data'
      ? { frames: await observeTransferData(page) }
      : await observeTransferSectionRenderers(page, profile);
    assert.deepEqual(diagnostics, [], profile);
    return { profile, ...result };
  }
  finally {
    await page.close();
  }
}

const output = process.argv[2];
assert.ok(output, 'Pass the output path');
const ssr = captureServer();
assert.deepEqual(ssr.diagnostics, [
  ['error', 'Warning: [antd: Transfer] `pagination` not support customize render list.']
]);
assert.deepEqual(captureServer(), ssr);
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const runs = [];
  for (let repeat = 0; repeat < 2; repeat++) {
    const cases = [];
    for (const profile of transferSectionProfiles) {
      cases.push(await captureBrowser(browser, scripts, profile));
    }
    const data = await captureBrowser(browser, scripts, 'data');
    runs.push({ cases, data });
  }

  assert.deepEqual(runs[0], runs[1]);
  const reference = { ...antDesignReactReference, viewport: transferSectionViewport,
    browser: browser.version(), repeat: runs.length };
  const header = JSON.stringify(reference, null, 2).replaceAll('\n', '\n  ');
  const diagnostics = JSON.stringify(ssr.diagnostics);
  const cases = ssr.samples.map(sample => '    ' + JSON.stringify(sample)).join(',\n');
  const { data } = runs[0];
  const frames = data.frames.map(frame => '    ' + JSON.stringify(frame)).join(',\n');
  const browserCases = JSON.stringify(runs[0].cases, null, 2).replaceAll('\n', '\n  ');
  writeFileSync(output, `{
  "reference": ${header},
  "serverDiagnostics": ${diagnostics},
  "search": ${JSON.stringify(ssr.search)},
  "ssr": [
${cases}
  ],
  "data": [
${frames}
  ],
  "browser": ${browserCases}
}\n`);
}
finally {
  await browser.close();
}
