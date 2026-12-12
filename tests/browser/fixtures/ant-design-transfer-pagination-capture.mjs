// Records the shared Pagination contract in the published React Transfer.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  observeTransferPagination, pagerLocale, pagerRows, pagerTargets, pagerViewport
} from '../transfer/transfer-pagination-driver.ts';

/** Uses only public provider and Transfer props, with stable target rows across updates. */
function mount({ locale, rows, targets }) {
  const h = React.createElement;
  const pagination = {
    className: 'provider-pager',
    style: { letterSpacing: '1px' },
    showSizeChanger: true,
    classNames: ({ props }) => ({
      root: `scope-${props.size}-${props.current}-${props.total}`, item: `slot-${props.pageSize}`
    }),
    styles: ({ props }) => ({
      root: { letterSpacing: '2px' }, item: { textIndent: `${props.current}px` }
    })
  };

  /** External updates leave the current page and the focused editor mounted. */
  function Example() {
    const [dataSource, setRows] = React.useState(rows);
    const [selection, setSelection] = React.useState([]);
    const [simple, setSimple] = React.useState(true);
    const [showSizeChanger, showSizes] = React.useState(false);

    const provider = {
      pagination, locale: { Pagination: locale }, theme: { token: { motion: false } }
    };
    return h(
      antd.ConfigProvider,
      provider,
      h('button', { id: 'trim', onClick: () => setRows(rows.slice(0, 36)) }, 'Trim'),
      h('button', { id: 'numbers', onClick: () => setSimple(false) }, 'Numbers'),
      h('button', { id: 'sizes', onClick: () => showSizes(true) }, 'Sizes'),
      h(antd.Transfer, {
        dataSource, targetKeys: targets, render: row => row.title, showSearch: true,
        onSelectChange: keys => setSelection(previous => [...previous, keys.join(',')]),
        pagination: { pageSize: 3, simple, showLessItems: true, showSizeChanger }
      }),
      h('output', { id: 'selection' }, selection.join('|'))
    );
  }

  const root = ReactDOM.createRoot(document.getElementById('root'));
  ReactDOM.flushSync(() => root.render(h(Example)));
  return antd.version;
}

/** Starts each sample with fresh React state and rejects renderer diagnostics. */
async function capture(browser, scripts) {
  const { locale, timeZone: timezoneId, version } = antDesignReactReference;
  const page = await browser.newPage({ viewport: pagerViewport, locale, timezoneId });
  const diagnostics = [];
  page.on('pageerror', error => diagnostics.push(error.message));
  page.on('console', entry => {
    if (['warning', 'error'].includes(entry.type())) diagnostics.push(entry.text());
  });

  try {
    await page.setContent('<!doctype html><div id="root"></div>');
    for (const script of scripts) await page.addScriptTag({ content: script });

    const mounted = await page.evaluate(mount, {
      locale: pagerLocale, rows: pagerRows, targets: pagerTargets
    });
    assert.equal(mounted, version);
    const observation = await observeTransferPagination(page);
    assert.deepEqual(diagnostics, []);
    return observation;
  }
  finally {
    await page.close();
  }
}

const [output] = process.argv.slice(2);
assert.ok(output, 'Pass the reference output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const observation = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), observation);
  const { frames, sizes, selection } = observation;
  const reference = {
    ...antDesignReactReference, viewport: pagerViewport, browser: browser.version(), repeat: 2
  };
  const header = JSON.stringify(reference, null, 2).replaceAll('\n', '\n  ');
  const options = JSON.stringify(sizes);
  const samples = frames.map(frame => `    ${JSON.stringify(frame)}`).join(',\n');
  const json = `{\n  "reference": ${header},\n  "selection": ${JSON.stringify(selection)},\n  "sizes": ${options},\n  "frames": [\n${samples}\n  ]\n}\n`;
  writeFileSync(output, json);
}
finally {
  await browser.close();
}
