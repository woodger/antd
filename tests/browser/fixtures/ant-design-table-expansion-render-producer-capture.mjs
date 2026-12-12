// Captures disclosure renderer inputs and detail lifetime from the verified React distribution.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  expansionProducerPrefix, expansionProducerProfiles, expansionProducerRows, expansionProducerTree,
  expansionProducerViewport, observeExpansionProducer
} from '../table-expansion-render-producer-driver.ts';

/** Mounts a controlled Table using the published expansion callbacks. */
async function mount(page, profile) {
  const version = await page.evaluate(({ profile, dataSource, prefixCls }) => {
    const { React, ReactDOM, antd } = window;
    const h = React.createElement;
    const virtual = profile === 'virtual';
    const columns = [{ key: 'key', title: 'Key', dataIndex: 'key' }];
    const theme = { token: { motion: false } };
    const expandableTypes = new Map();
    window.readExpandableTypes = () => Object.fromEntries(expandableTypes);

    /** Supplies a real button wired to the source callback alongside the recorded icon arguments. */
    function iconParts(info, owner) {
      const { record, expandable, expanded, onExpand } = info;
      expandableTypes.set(record.key, Array.isArray(expandable) ? 'array' : typeof expandable);
      const label = [owner, info.prefixCls, record.key, Number(expanded), Number(Boolean(expandable))].join('/');
      const marker = h('small', { key: 'marker', 'data-produced-expand': '' }, label);
      const authored = record.key === 'b' && owner === 'local';
      const button = expandable ? h('button', {
        key: 'button', type: 'button', 'aria-label': 'Toggle ' + record.key,
        'aria-expanded': expanded, 'data-authored-expand': authored ? '' : undefined,
        onClick: event => {
          event.stopPropagation();
          onExpand(record, event);
        }
      }) : null;
      return [marker, [button, false]];
    }

    /** Records all detail arguments while returning nested, numeric, and empty content. */
    function details(row, index, indent, expanded) {
      if (row.key === 'b') return 0;
      if (row.key === 'c') return null;
      return [h('strong', { key: 'label' }, 'Detail'), [' ',
        `${row.key}/${index}/${indent}/${Number(expanded)}`,
        h('input', { key: 'draft', 'aria-label': 'Detail draft' }), false]];
    }

    /** Preserves the current Table owner while switching from provider to local rendering. */
    function Owner() {
      const [useLocal, setUseLocal] = React.useState(false);
      const [keys, setKeys] = React.useState([]);
      const [events, setEvents] = React.useState([]);
      const record = (...event) => setEvents(previous => [...previous, event]);
      const table = { expandable: { expandIcon: info => iconParts(info, 'provider') } };
      const expandable = {
        expandIcon: useLocal ? info => iconParts(info, 'local') : undefined,
        expandedRowRender: profile === 'tree' ? undefined : details,
        rowExpandable: row => row.key !== 'blocked',
        expandedRowClassName: row => 'producer-detail-' + row.key,
        forceRender: profile === 'retained',
        expandRowByClick: true,
        expandedRowKeys: keys,
        onExpand: (expanded, row) => record('expand', expanded, row.key),
        onExpandedRowsChange: next => {
          record('keys', next);
          setKeys(next);
        }
      };
      return h(React.Fragment, null,
        h('button', { type: 'button', onClick: () => setUseLocal(true) }, 'Use local renderer'),
        h(antd.ConfigProvider, { theme, table }, h(antd.Table, {
          dataSource, columns, expandable, prefixCls, virtual, size: 'small', pagination: false,
          scroll: virtual ? { x: 460, y: 300 } : undefined,
          onRow: row => ({ onClick: () => record('row', row.key) })
        })),
        h('output', { 'data-expansion-producer-events': '' }, JSON.stringify(events)));
    }

    const root = ReactDOM.createRoot(document.getElementById('table-expansion-render-producer'));
    ReactDOM.flushSync(() => root.render(h(Owner)));
    return antd.version;
  }, {
    profile, prefixCls: expansionProducerPrefix,
    dataSource: profile === 'tree' ? expansionProducerTree : expansionProducerRows
  });
  assert.equal(version, antDesignReactReference.version);
}

/** Repeats each mode with independent documents and callback state. */
async function capture(browser, scripts) {
  const cases = [];
  for (const profile of expansionProducerProfiles) {
    const { locale, timeZone } = antDesignReactReference;
    const page = await browser.newPage({ viewport: expansionProducerViewport, locale, timezoneId: timeZone });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) errors.push(message.text());
    });
    try {
      await page.setContent('<section id="table-expansion-render-producer"></section>');
      for (const content of scripts) await page.addScriptTag({ content });
      await mount(page, profile);
      const frames = await observeExpansionProducer(page, profile);
      const expandableTypes = await page.evaluate(() => window.readExpandableTypes());
      assert.deepEqual(errors, []);
      cases.push({ profile, frames, expandableTypes });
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
    viewport: expansionProducerViewport, browser: browser.version() };
  const metadata = JSON.stringify(reference, null, 2).replaceAll('\n', '\n  ');
  const rows = cases.map(item => '    ' + JSON.stringify(item)).join(',\n');
  writeFileSync(output, '{\n  "reference": ' + metadata + ',\n  "cases": [\n' + rows + '\n  ]\n}\n');
}
finally {
  await browser.close();
}
