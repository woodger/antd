// Measures nested panel and icon contents in the published React Splitter.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { observeSplitterContent } from '../splitter/splitter-content-driver.ts';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';

/** Mounts two panels with distinct destroyOnHidden policies and custom bar contents. */
function renderSplitterContent(target) {
  const { React, ReactDOM, antd } = window;
  const h = React.createElement;
  const items = [
    { id: 'alpha', label: 'Alpha', defaultSize: '30%', min: 120, destroyOnHidden: false },
    { id: 'beta', label: 'Beta', min: 90, destroyOnHidden: true }
  ];

  /** Supplies nested panel children equivalent to the public Svelte declarations and items. */
  function panel({ id, label, ...options }) {
    const heading = h('strong', { key: 'heading', 'data-declared-label': id }, label);
    const editor = h('input', {
      key: 'editor', 'aria-label': `${label} editor`, defaultValue: `${label} draft`
    });
    const children = ['Panel ', [0, ': ', [[heading, editor], false]]];
    return h(antd.Splitter.Panel, {
      ...options, key: id, className: `declared-panel-${id}`, collapsible: true
    }, children);
  }

  /** Builds authored icon fragments for each independently customized slot. */
  function icon(label) {
    const node = h('strong', { key: label, 'data-splitter-fragment': label }, label);
    return [0, [false, ' ', node]];
  }

  const root = ReactDOM.createRoot(target);
  ReactDOM.flushSync(() => root.render(h(antd.Splitter, {
    className: 'declared-splitter',
    style: { width: 600, height: 120 },
    destroyOnHidden: true,
    draggerIcon: icon('Drag'),
    collapsible: { icon: { start: icon('Fold'), end: icon('Expand') } }
  }, items.map(panel))));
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
  await page.locator('#root').evaluateHandle(renderSplitterContent);

  const result = await observeSplitterContent(page);

  assert.deepEqual(errors, []);
  writeFileSync(process.argv[2], JSON.stringify({ version, revision, ...result }, null, 2) + '\n');
  console.log('Measured the composed splitter panels, bar icons, and native editor lifecycle.');
}
finally {
  await browser.close();
}
