// Measures Typography's delegated portal placement without enabling onPopupAlign.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { readOverlayPortalGeometry } from '../overlay-portal-geometry-metrics.ts';
import {
  overlayPortalFrame, overlayPortalPopup, overlayPortalSpace, overlayPortalViewport,
  typographyPortalCases, typographyPortalText, typographyPortalTrigger
} from './overlay-portal-geometry-cases.ts';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';

/** Mounts the pinned Text and directs its popup to a local or inherited container. */
async function mount(page, scripts, sample) {
  await page.setContent(`<!doctype html><body style="margin:0">
    <div id="geometry-frame" style="${overlayPortalFrame}${sample.frame}">
      <div style="${overlayPortalSpace}">
        <div id="geometry-portal" style="position:absolute;inset:0;">
          <div id="geometry-owner" style="position:absolute;${sample.anchor}"></div>
        </div>
      </div>
    </div>`);
  await page.addStyleTag({ content: `#geometry-anchor { ${typographyPortalTrigger} }` });
  for (const content of scripts) await page.addScriptTag({ content });

  const version = await page.evaluate(({ text, inherited, popupStyle }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useState } = React;
    const owner = document.getElementById('geometry-owner');
    const portal = document.getElementById('geometry-portal');
    const declarations = Object.fromEntries(popupStyle.split(';').filter(Boolean).map(
      declaration => declaration.split(':')
    ));

    /** Uses the standard click trigger and retains the owner while its popup is open. */
    function Fixture() {
      const [open, setOpen] = useState(false);
      const ellipsis = { tooltip: {
        title: h('input', { 'aria-label': 'Overlay draft', defaultValue: 'Initial draft' }),
        open, onOpenChange: setOpen, trigger: 'click', placement: 'bottom',
        getPopupContainer: inherited ? undefined : () => portal,
        styles: { root: declarations }, classNames: { root: 'geometry-overlay' }
      } };
      return h(antd.ConfigProvider, {
        theme: { token: { motion: false } }, getPopupContainer: inherited ? () => portal : undefined
      }, h(antd.Typography.Text, { id: 'geometry-anchor', ellipsis }, text));
    }

    const root = ReactDOM.createRoot(owner);
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, { text: typographyPortalText, inherited: Boolean(sample.provider), popupStyle: overlayPortalPopup });
  assert.equal(version, antDesignReactReference.version);
}

/** Waits for trigger alignment and records its painted boxes without reading private state. */
async function measure(page) {
  await page.evaluate(async () => {
    for (let i = 0; i < 12; i++) {
      await new Promise(requestAnimationFrame);
    }
  });
  const geometry = await page.evaluate(readOverlayPortalGeometry, false);
  assert.ok(geometry?.portaled);
  return geometry;
}

/** Records geometry plus the editor's identity and focus through a scroll and transform update. */
async function capture(browser, scripts) {
  const { locale, timeZone } = antDesignReactReference;
  const samples = [];
  for (const sample of typographyPortalCases) {
    const page = await browser.newPage({
      viewport: overlayPortalViewport, locale, timezoneId: timeZone, reducedMotion: 'reduce'
    });
    page.setDefaultTimeout(6000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) errors.push(message.text());
    });
    try {
      await mount(page, scripts, sample);
      await page.locator('#geometry-anchor').click();
      const editor = page.getByRole('textbox', { name: 'Overlay draft' });
      await editor.waitFor({ state: 'visible' });
      const initial = await measure(page);
      let changed;
      if (sample.scroll !== undefined) {
        await editor.fill('Keep this draft');
        await editor.evaluate(node => node.setSelectionRange(1, 6));
        const original = await editor.elementHandle();
        await page.locator('#geometry-frame').evaluate((frame, update) => {
          if (update.transform) frame.style.transform = update.transform;
          frame.scrollTop = update.scroll;
        }, { transform: sample.transform, scroll: sample.scroll });
        changed = await measure(page);
        assert.equal(await editor.evaluate((node, first) => node === first, original), true);
        assert.deepEqual(await editor.evaluate(node => [
          node === document.activeElement, node.value, node.selectionStart, node.selectionEnd
        ]), [true, 'Keep this draft', 1, 6]);
      }
      samples.push({ name: sample.name, initial, changed });
      assert.deepEqual(errors, [], sample.name);
    }
    finally {
      await page.close();
    }
  }
  return samples;
}

const output = process.argv[2];
assert.ok(output, 'Pass the reference output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const cases = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), cases);
  const reference = {
    ...antDesignReactReference, viewport: overlayPortalViewport, browser: browser.version(), repeat: 2
  };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
