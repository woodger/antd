// Captures painted surfaces and dismissal at the same screen points as the Svelte test.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import { modalLocalLayoutHeight, modalLocalLayoutHost, modalLocalLayoutViewport }
  from './modal-local-layout-cases.ts';
import { editModalAncestorClip, modalAncestorClipCases, modalClipPaintStyle, readModalClipPaint }
  from './modal-ancestor-clip-cases.ts';
import { mountReactModalLayout } from './modal-local-layout-react.mjs';

/** Lets the browser paint the mounted panel and its current CSS clipping. */
async function samplePaint(page, points) {
  await page.evaluate(async () => {
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
  });
  return readModalClipPaint(page, points);
}

/** Records the panel and mask before and after the source clip changes. */
async function observe(page, sample) {
  const modal = page.getByRole('dialog', { name: 'Local Modal' });
  await page.locator('#local-modal-opener').click();
  await modal.waitFor();
  const before = await samplePaint(page, sample.points);
  assert.equal(before[0], 'outside', sample.name);
  await page.mouse.click(...sample.points[0]);
  assert.ok(await modal.isVisible(), sample.name);

  let after;
  if (sample.edit) {
    await page.evaluate(editModalAncestorClip, sample.edit);
    after = await samplePaint(page, sample.points);
  }

  const close = (after ?? before).indexOf('mask');
  assert.ok(close >= 0, sample.name);
  await page.mouse.click(...sample.points[close]);
  await modal.waitFor({ state: 'hidden' });
  return { name: sample.name, before, after, close };
}

/** Compares independent documents with the same verified React bundle and viewport. */
async function capture(browser, scripts) {
  const frames = [];
  const { locale, timeZone: timezoneId, version } = antDesignReactReference;
  for (const sample of modalAncestorClipCases) {
    const page = await browser.newPage({ viewport: modalLocalLayoutViewport, locale, timezoneId });
    page.setDefaultTimeout(6000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) errors.push(message.text());
    });

    try {
      await page.setContent(`${sample.svgClip ?? ''}<main id="fixture"></main>`);
      await page.addStyleTag({ content: modalClipPaintStyle });
      for (const content of scripts) await page.addScriptTag({ content });
      assert.equal(await page.evaluate(() => antd.version), version);
      const args = { sample, hostStyle: modalLocalLayoutHost, height: modalLocalLayoutHeight };
      await page.addScriptTag({ content: `(${mountReactModalLayout})(${JSON.stringify(args)});` });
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
