import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { runInContext } from 'node:vm';
import { chromium } from '@playwright/test';
import {
  observeTableEmptyProducer, tableEmptyProducerFrame, tableEmptyProducerProfiles,
  tableEmptyProducerRows, tableEmptyProducerViewport
} from '../table-empty-producer-driver.ts';
import {
  antDesignReactReference, antDesignReactServerRecord, createAntDesignReactServerContext,
  loadAntDesignReactScripts
} from './ant-design-react-source.mjs';

/** Creates the same fixture for the published React DOM and server entry points. */
function sourceFixture(profile, rows) {
  const h = React.createElement;
  const calls = [];

  /** Exposes updates to the settings controlling the native emptyText function. */
  function Owner() {
    const [content, setContent] = React.useState(profile.content ?? 'rich');
    const [dataset, setDataset] = React.useState(profile.dataset);
    const [spinning, setSpinning] = React.useState(profile.pending ?? false);
    const [filtered, setFiltered] = React.useState(profile.filtered ?? false);
    const [label, setLabel] = React.useState('Empty result');
    const render = React.useCallback((...args) => {
      calls.push(`local:${args.length}`);
      if (content === 'zero') return 0;
      if (content === 'blank') return undefined;
      const editor = h('input', { key: 'draft', 'aria-label': 'Empty draft', defaultValue: 'Initial draft' });
      return [label, [' ', 0, editor, false]];
    }, [content, label]);
    const columns = [{
      key: 'name', title: 'Name', dataIndex: 'name',
      filters: [{ text: 'No records', value: 'none' }],
      filteredValue: filtered ? ['none'] : null,
      onFilter: (value, row) => row.name === value
    }];
    const actions = [
      ['Finish loading', () => setSpinning(false)], ['Rename empty result', () => setLabel('Renamed result')],
      ['Show records', () => setDataset('rows')], ['Exclude records', () => setFiltered(true)],
      ['Show zero', () => setContent('zero')], ['Leave blank', () => setContent('blank')],
      ['Use shared empty', () => setContent('provider')]
    ];
    const renderEmpty = name => {
      calls.push(`provider:${name}`);
      return `Shared ${name}`;
    };
    const dataSource = dataset === 'rows' ? rows : dataset === 'empty' ? [] : undefined;
    return h('section', { id: 'table-empty-producer' },
      h(antd.ConfigProvider, { theme: { token: { motion: false } }, renderEmpty },
        h(antd.Table, { dataSource, columns, loading: { spinning }, pagination: false,
          locale: { emptyText: content === 'provider' ? undefined : render } })),
      ...actions.map(([key, onClick]) => h('button', { key, type: 'button', onClick }, key)));
  }

  return { app: h(Owner), calls };
}

/** Records live state and server-rendered output from the verified upstream packages. */
async function capture(browser, scripts) {
  const { locale, timeZone } = antDesignReactReference;
  const page = await browser.newPage({ viewport: tableEmptyProducerViewport, locale, timezoneId: timeZone });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (['error', 'warning'].includes(message.type())) errors.push(message.text());
  });
  try {
    const factory = `(${sourceFixture.toString()})`;
    const rows = JSON.stringify(tableEmptyProducerRows);
    await page.setContent('<main></main>');
    for (const content of scripts) await page.addScriptTag({ content });
    await page.addScriptTag({ content: `
      const { app } = ${factory}({ pending: true }, ${rows});
      const root = ReactDOM.createRoot(document.querySelector('main'));
      ReactDOM.flushSync(() => root.render(app));
    ` });
    assert.equal(await page.evaluate(() => antd.version), antDesignReactReference.version);
    const frames = await observeTableEmptyProducer(page);

    const context = createAntDesignReactServerContext();
    const server = [];
    for (const { id, profile } of tableEmptyProducerProfiles) {
      const result = runInContext(`(() => {
        const { app, calls } = ${factory}(${JSON.stringify(profile)}, ${rows});
        return JSON.stringify({ body: ReactDOMServer.renderToString(app), calls });
      })()`, context);
      const { body, calls } = JSON.parse(result);
      await page.setContent(body);
      const frame = await tableEmptyProducerFrame(page);
      server.push({ id, profile, frame, calls });
    }

    assert.deepEqual(errors, []);
    return { frames, server };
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
  const snapshots = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), snapshots);
  const reference = { ...antDesignReactReference, tableVersion: '1.11.1',
    serverRecord: antDesignReactServerRecord, repeat: 2, viewport: tableEmptyProducerViewport,
    browser: browser.version() };
  writeFileSync(output, JSON.stringify({ reference, ...snapshots }, null, 2) + '\n');
}
finally {
  await browser.close();
}
