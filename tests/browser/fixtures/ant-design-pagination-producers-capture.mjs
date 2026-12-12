import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import {
  observePaginationProducers, paginationProducerModes, paginationProducerRows,
  paginationProducerViewport
} from '../pagination/pagination-producers-driver.ts';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';

/** Mounts public React Pagination and Table from the verified published scripts. */
async function mount(page) {
  const version = await page.evaluate(({ modes, records }) => {
    const h = React.createElement;
    const columns = [{ key: 'name', dataIndex: 'name', title: 'Record' }];
    const theme = { token: { motion: false } };

    /** Applies the same return values and records the original owner callbacks. */
    function Owner() {
      const [mode, updateMode] = React.useState('Full');
      const [events, updateEvents] = React.useState([]);
      const record = (name, current, size) => updateEvents(list => [...list, [name, current, size]]);

      /** Returns the original or authored node, including scalar and empty outputs. */
      function itemRender(page, type, original) {
        if (mode === 'Trim left') {
          if (type === 'prev') return undefined;
          if (type === 'jump-prev') return 0;
          if (type === 'jump-next') return [[0, React.cloneElement(original, { key: 'original' })], false];
          if (type === 'next') return h('button', { type: 'button', 'data-produced-next': '' }, `Next ${page}`);
          if (page === 5) return false;
        }
        if (mode === 'Trim right') {
          if (type === 'next') return '';
          if (type === 'jump-next') return null;
          if (type === 'jump-prev') return [];
          if (type === 'page' && page === 8) return true;
        }
        return original;
      }

      /** Uses the normalized positional arguments of showTotal. */
      function showTotal(total, [first, last]) {
        if (mode === 'Trim left') return 0;
        if (mode === 'Trim right') return null;
        return `${first}–${last} of ${total}`;
      }

      /** Uses the owner callback of the embedded size changer component. */
      function SizeChanger({ value, disabled, onChange }) {
        if (mode === 'Empty size') return undefined;

        const otherSize = value === 10 ? 20 : 10;
        return [h('button', { key: 'size', type: 'button', 'data-produced-size': '', disabled,
          onClick: () => onChange(otherSize) }, `Size ${value} → ${otherSize}`)];
      }

      const options = { defaultCurrent: 6, itemRender, showTotal };
      const primary = h(antd.Pagination, { ...options, total: 200, showSizeChanger: true,
        simple: mode === 'Simple', components: { sizeChanger: SizeChanger },
        onChange: (page, size) => record('primary', page, size),
        onShowSizeChange: (page, size) => record('size', page, size) });
      const table = h(antd.Table, { columns, dataSource: records, pagination: { ...options,
        showSizeChanger: false, onChange: (page, size) => record('table', page, size) } });
      return h('section', { id: 'pagination-producers' }, h(antd.ConfigProvider, { theme },
        h('div', { id: 'producer-primary' }, primary), h('div', { id: 'producer-table' }, table)),
        ...modes.map(label => h('button', { key: label, type: 'button', onClick: () => updateMode(label) }, label)),
        h('output', { 'data-pager-events': '' }, JSON.stringify(events)));
    }

    const root = ReactDOM.createRoot(document.querySelector('main'));
    ReactDOM.flushSync(() => root.render(h(Owner)));
    return antd.version;
  }, { modes: paginationProducerModes, records: paginationProducerRows });
  assert.equal(version, antDesignReactReference.version);
}

/** Collects the fixture observations with all source warnings and errors treated as failures. */
async function capture(browser, scripts) {
  const { locale, timeZone } = antDesignReactReference;
  const page = await browser.newPage({ viewport: paginationProducerViewport, locale, timezoneId: timeZone });
  page.setDefaultTimeout(8000);
  const diagnostics = [];
  page.on('pageerror', error => diagnostics.push(error.message));
  page.on('console', message => {
    if (['warning', 'error'].includes(message.type())) diagnostics.push(message.text());
  });

  try {
    await page.setContent('<main></main>');
    for (const content of scripts) await page.addScriptTag({ content });

    await mount(page);
    const frames = await observePaginationProducers(page);
    assert.deepEqual(diagnostics, []);
    return frames;
  }
  catch (error) {
    throw new Error(`React Pagination capture failed: ${diagnostics.join('\n')}`, { cause: error });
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
  const reference = { ...antDesignReactReference, rcPagination: '1.4.0', repeat: 2,
    viewport: paginationProducerViewport, browser: browser.version() };
  const metadata = JSON.stringify(reference, null, 2).replaceAll('\n', '\n  ');
  const rows = frames.map(frame => '    ' + JSON.stringify(frame)).join(',\n');
  writeFileSync(output, '{\n  "reference": ' + metadata + ',\n  "frames": [\n' + rows + '\n  ]\n}\n');
}
finally {
  await browser.close();
}
