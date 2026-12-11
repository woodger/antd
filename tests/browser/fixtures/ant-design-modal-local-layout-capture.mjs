// Captures Ant Design React's panel box and physical backdrop dismissal under transformed hosts.
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  modalLocalLayoutCases, modalLocalLayoutHeight, modalLocalLayoutHost, modalLocalLayoutMovedPoint,
  modalLocalLayoutOutsidePoint, modalLocalLayoutViewport, readModalLocalLayout, readModalMaskPaint
} from './modal-local-layout-cases.ts';

/** Mounts the authored host separately from the Modal's resolved portal. */
function mountFixture({ sample, hostStyle, height }) {
  const { React, ReactDOM, antd } = window;
  const { createElement: h, useState } = React;

  /** Keeps the portaled and inline cases under the same positioned host. */
  function Fixture() {
    const [open, setOpen] = useState(false);
    const host = h('div', { id: 'local-modal-host', ref: node => {
      if (node) node.style.cssText = hostStyle + (sample.hostStyle ?? '');
    } }, h(antd.ConfigProvider, { theme: { token: { motion: false } } }, h(antd.Modal, {
      open, title: 'Local Modal', width: sample.width, centered: sample.centered, footer: null,
      style: { height: sample.autoHeight ? undefined : height, paddingBottom: 0, boxSizing: 'border-box' },
      getContainer: sample.portal ? () => document.getElementById('local-modal-host') : false,
      classNames: sample.customMask ? { mask: 'local-modal-mask' } : undefined,
      onCancel: () => setOpen(false)
    }, h('input', { 'aria-label': 'Local draft', defaultValue: 'Original draft' }))));

    return h(React.Fragment, null,
      h('button', {
        id: 'local-modal-opener', style: { position: 'relative', zIndex: 1 },
        onClick: () => setOpen(true)
      }, 'Open local Modal'),
      h('div', { ref: node => {
        if (node && sample.frameStyle) node.style.cssText = sample.frameStyle;
      } }, host)
    );
  }

  const root = ReactDOM.createRoot(document.getElementById('fixture'));
  ReactDOM.flushSync(() => root.render(h(Fixture)));
}

/** Reads layout before dismissal and checks the same physical points for each case. */
async function observe(page, sample) {
  const opener = page.locator('#local-modal-opener');
  const modal = page.getByRole('dialog', { name: 'Local Modal' });
  await opener.click();
  await modal.waitFor();
  const panel = await page.evaluate(readModalLocalLayout);
  const maskPaint = await readModalMaskPaint(page, [modalLocalLayoutOutsidePoint, sample.maskPoint]);
  await page.mouse.click(...modalLocalLayoutOutsidePoint);
  const outsideCloses = !(await modal.isVisible());
  if (outsideCloses) {
    await opener.click();
    await modal.waitFor();
  }

  await page.mouse.click(...sample.maskPoint);
  await modal.waitFor({ state: 'hidden' });
  let update;
  if (sample.liveHostStyle) {
    await opener.click();
    await modal.waitFor();
    await page.locator('#local-modal-host').evaluate((host, style) => {
      host.style.cssText += `;${style}`;
    }, sample.liveHostStyle);
    const updatedPanel = await page.evaluate(readModalLocalLayout);
    const updatedPaint = await readModalMaskPaint(page, [sample.maskPoint, modalLocalLayoutMovedPoint]);
    await page.locator('#local-modal-host').evaluate(host => { host.style.transform = 'none'; });
    const restoredPanel = await page.evaluate(readModalLocalLayout);
    update = { panel: updatedPanel, maskPaint: updatedPaint, restoredPanel };
  }

  return { name: sample.name, panel, maskPaint, outsideCloses, update };
}

/** Repeats every case in an independent document and records the pinned source. */
async function capture(browser, scripts) {
  const frames = [];
  const { locale, timeZone: timezoneId, version } = antDesignReactReference;
  for (const sample of modalLocalLayoutCases) {
    const page = await browser.newPage({ viewport: modalLocalLayoutViewport, locale, timezoneId });
    page.setDefaultTimeout(6000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) errors.push(message.text());
    });

    try {
      await page.setContent('<main id="fixture"></main>');
      for (const content of scripts) await page.addScriptTag({ content });
      assert.equal(await page.evaluate(() => antd.version), version);
      const args = { sample, hostStyle: modalLocalLayoutHost, height: modalLocalLayoutHeight };
      await page.addScriptTag({ content: `(${mountFixture})(${JSON.stringify(args)});` });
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
  const cases = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), cases);
  const reference = {
    ...antDesignReactReference, viewport: modalLocalLayoutViewport, browser: browser.version(), repeat: 2
  };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
