// Measures built-in label and group search through the published React components.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { readOptionSearchRows } from '../option-content-search-metrics.ts';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';

const profiles = ['select-field', 'select-label', 'select-tags', 'auto-complete', 'tree-select'];
const queries = [
  '', 'CaFé', ' Cafe\u0301 ', '0,dEsK', 'needle', 'alphA', 'Flat0', 'Flat,0',
  'Decorated', '[object Object]', ''
];

/** Renders actual options with the same mix of text, zero, and an opaque JSX label. */
function renderProfile(element, profile) {
  const { React, ReactDOM, antd } = window;
  const h = React.createElement;
  const decorated = h('strong', { key: 'decorated', 'data-option-search-fragment': '' }, 'Decorated');
  const heading = ['Café', ' ', [0, 'Desk', decorated], '!'];
  const stocked = ['Stock', [decorated, false, null], ' after'];
  const flat = ['Flat', 0];
  const options = [
    { key: 'office', label: heading, options: [
      { value: 'needle-value', label: 'Alpha' }, { value: 'second', label: 'Beta' }
    ] },
    { value: 'stock', label: stocked },
    { value: 'plain', label: flat },
    { value: 'opaque', label: decorated }
  ];
  const shared = { open: true, virtual: false, style: { width: 260 },
    notFoundContent: 'No matches', 'aria-label': 'Option search' };
  let control;
  if (profile === 'auto-complete') {
    control = h(antd.AutoComplete, { ...shared, options, showSearch: { filterOption: true } });
  }
  else if (profile === 'tree-select') {
    const treeData = [
      { value: 'office', title: heading, children: [
        { value: 'needle-value', title: 'Alpha' }, { value: 'second', title: 'Beta' }
      ] },
      { value: 'stock', title: stocked },
      { value: 'plain', title: flat },
      { value: 'opaque', title: decorated }
    ];
    control = h(antd.TreeSelect, { ...shared, treeData, treeDefaultExpandAll: true,
      showSearch: { treeNodeFilterProp: 'title' } });
  }
  else {
    /** Applies the established implicit Svelte search via Ant Design's public predicate. */
    function nativeLabelMatch(search, option) {
      const label = String(option.label ?? '').normalize('NFKD').toLowerCase();
      const query = search.trim().normalize('NFKD').toLowerCase();
      return label.includes(query);
    }

    const showSearch = profile === 'select-label'
      ? { filterOption: nativeLabelMatch } : { optionFilterProp: 'label' };
    control = h(antd.Select, { ...shared, options, showSearch,
      mode: profile === 'select-tags' ? 'tags' : undefined });
  }

  const root = ReactDOM.createRoot(element);
  ReactDOM.flushSync(() => root.render(h(antd.ConfigProvider,
    { theme: { token: { motion: false } } }, control)));
  return root;
}

const { version, revision } = antDesignReactReference;
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
  args: process.platform === 'linux' ? ['--enable-gpu', '--use-angle=vulkan'] : ['--enable-gpu']
});

try {
  const page = await browser.newPage({ locale: 'en-US', timezoneId: 'UTC' });
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.setContent('<!doctype html><html lang="en"><body><div id="root"></div></body></html>');
  for (const content of loadAntDesignReactScripts()) {
    await page.addScriptTag({ content });
  }
  assert.equal(await page.evaluate(() => window.antd.version), version);

  const cases = [];
  const editor = page.getByRole('combobox', { name: 'Option search', exact: true });
  for (const profile of profiles) {
    const root = await page.locator('#root').evaluateHandle(renderProfile, profile);
    await page.locator('.ant-select-dropdown:visible').waitFor();
    const observations = [];
    for (const query of queries) {
      await editor.fill(query);
      await page.evaluate(async () => {
        await new Promise(requestAnimationFrame);
        await new Promise(requestAnimationFrame);
      });
      observations.push({ query, rows: await page.evaluate(readOptionSearchRows, profile) });
    }
    cases.push({ profile, observations });
    await root.evaluate(root => root.unmount());
    await root.dispose();
  }

  assert.deepEqual(errors, []);
  const source = 'Ant Design UMD. select-label uses its public filterOption with the native label matcher.';
  writeFileSync(process.argv[2], JSON.stringify({ version, revision, source, cases }, null, 2) + '\n');
  console.log(`Captured ${cases.length} option search profiles with ${queries.length} observations each.`);
}
finally {
  await browser.close();
}
