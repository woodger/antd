// Measures the composed content and delayed loading lifecycle of the published React Spin.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { observeSpinContent, spinContentDelay } from '../spin/spin-content-driver.ts';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';

/** Mounts public Spin instances with distinct structured and falsy content cases. */
function renderSpinContent(target, delay) {
  const { React, ReactDOM, antd } = window;
  const h = React.createElement;

  /** Replaces descriptions and children without changing the editor's position in its array. */
  function Fixture() {
    const [spinning, setSpinning] = React.useState(false);
    const [revision, setRevision] = React.useState(0);
    const description = [`Loading ${revision}: `, [0, false, h('strong', {
      key: 'description', 'data-spin-fragment': 'description'
    }, ' records')]];
    const draft = h('input', {
      key: 'draft', 'data-spin-fragment': 'draft', 'aria-label': 'Spin content draft',
      defaultValue: 'initial draft'
    });
    const children = [`Draft ${revision}: `, [0, [draft, null, h('span', {
      key: 'hint', 'data-spin-fragment': 'hint'
    }, ' end')]]];
    const progress = ['Waiting: ', [0, h('strong', {
      key: 'standalone', 'data-spin-fragment': 'standalone'
    }, ' checks'), false]];

    return h(antd.ConfigProvider, { theme: { token: { motion: false } } },
      h('main', null,
        h('button', { type: 'button', onClick: () => setSpinning(true) }, 'Start composed Spin'),
        h('button', { type: 'button', onClick: () => setRevision(1) }, 'Update composed Spin'),
        h('button', { type: 'button', onClick: () => setSpinning(false) }, 'Stop composed Spin'),
        h('section', { 'data-spin-content': 'standalone' }, h(antd.Spin, { description: progress })),
        h('section', { 'data-spin-content': 'empty' }, h(antd.Spin, { description: [], children: [] })),
        h('section', { 'data-spin-content': 'zero' }, h(antd.Spin, { description: 0, children: 0 })),
        h('section', { 'data-spin-content': 'draft' }, h(antd.Spin, {
          spinning, delay, description, children, 'aria-label': 'Composed draft'
        }))));
  }

  const root = ReactDOM.createRoot(target);
  ReactDOM.flushSync(() => root.render(h(Fixture)));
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
  await page.locator('#root').evaluateHandle(renderSpinContent, spinContentDelay);

  const result = await observeSpinContent(page);

  assert.deepEqual(errors, []);
  writeFileSync(process.argv[2], JSON.stringify({ version, revision, ...result }, null, 2) + '\n');
  console.log('Measured composed Spin slots, delayed visibility and the retained draft.');
}
finally {
  await browser.close();
}
