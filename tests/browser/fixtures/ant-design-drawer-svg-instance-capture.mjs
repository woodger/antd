// Records SVG instance clips in Ant Design React under the same projected container.
import { strict as assert } from 'node:assert';
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { readDrawerPortalGeometry } from '../drawer-portal-metrics.ts';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import { drawerAncestorClipCases, updateDrawerSVGInstance } from './drawer-ancestor-clip-cases.ts';
import { drawerPortalViewport } from './drawer-portal-cases.ts';

const cases = drawerAncestorClipCases.filter(item => item.name.startsWith('ancestor-svg-instance-'));
const css = readFileSync('tests/browser/fixtures/drawer-portal.css', 'utf8');
const { version, locale, timeZone } = antDesignReactReference;

/** Uses the verified inline Drawer and the layout that the Svelte fixture renders. */
function mountFixture(sample) {
  const { React, ReactDOM, antd } = window;
  const { createElement: h, useState } = React;

  /** Mounts the panel in a projective descendant of the ancestor's SVG clip. */
  function Fixture() {
    const [open, setOpen] = useState(false);
    return h(antd.ConfigProvider, { theme: { token: { motion: false } } },
      h('button', { id: 'drawer-opener', onClick: () => setOpen(true) }, 'Open portal Drawer'),
      h('div', { className: 'drawer-portal-world', ref: node => {
        if (node) node.style.cssText = sample.outer;
      } }, h('div', { className: 'drawer-portal-frame', ref: node => {
        if (node) node.style.cssText = sample.frame;
      } }, h('div', { className: 'drawer-portal-host', ref: node => {
        if (node) node.style.cssText = sample.host;
      } }, h(antd.Drawer, {
        open, title: 'Portal Drawer', size: sample.size, getContainer: false,
        onClose: () => setOpen(false)
      }, h('input', { 'aria-label': 'Drawer draft', defaultValue: 'Original draft' }))))));
  }

  const root = ReactDOM.createRoot(document.getElementById('drawer-portal-fixture'));
  ReactDOM.flushSync(() => root.render(h(Fixture)));
}

/** Samples the same physical points before and after a live change to the instance's variables. */
async function observe(page, sample) {
  const points = sample.points;
  const hitTest = () => page.evaluate(points => points.map(([x, y]) => {
    const node = document.elementFromPoint(x, y);
    if (node?.closest('.ant-drawer-content-wrapper')) return 'panel';
    return node?.classList.contains('ant-drawer-mask') ? 'mask' : 'outside';
  }), points);

  const root = (await page.evaluate(readDrawerPortalGeometry)).root;
  const hits = await hitTest();
  const instance = page.locator('#drawer-portal-use');
  await instance.evaluate(updateDrawerSVGInstance, sample.instanceUpdate);

  return { name: sample.name, root, hits, updatedHits: await hitTest() };
}

/** Repeats the reference with a fresh document and checks browser diagnostics. */
async function capture(browser, scripts) {
  const frames = [];
  for (const sample of cases) {
    const page = await browser.newPage({
      viewport: drawerPortalViewport, locale, timezoneId: timeZone, reducedMotion: 'reduce'
    });
    page.setDefaultTimeout(6000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) errors.push(message.text());
    });

    try {
      await page.setContent(sample.svgClip + '<main id="drawer-portal-fixture"></main>');
      await page.addStyleTag({ content: css });
      for (const content of scripts) await page.addScriptTag({ content });
      assert.equal(await page.evaluate(() => antd.version), version);
      await page.addScriptTag({ content: `(${mountFixture})(${JSON.stringify(sample)});` });
      await page.locator('#drawer-opener').click();
      await page.locator('.ant-drawer-open .ant-drawer-mask').waitFor();
      frames.push(await observe(page, sample));
      assert.deepEqual(errors, [], sample.name);
    }
    finally {
      await page.close();
    }
  }
  return frames;
}

const output = process.argv[2];
assert.ok(output, 'Pass the reference output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const frames = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), frames);
  const reference = {
    ...antDesignReactReference, viewport: drawerPortalViewport, browser: browser.version(), repeat: 2
  };
  writeFileSync(output, JSON.stringify({ reference, cases: frames }, null, 2) + '\n');
}
finally {
  await browser.close();
}
