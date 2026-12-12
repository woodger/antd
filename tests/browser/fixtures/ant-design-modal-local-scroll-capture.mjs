// Captures the local rc-dialog wrapper's scroll range, paint, and keyboard reach.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import { modalClipPaintStyle, readModalClipPaint } from './modal-ancestor-clip-cases.ts';
import { modalLocalLayoutHeight, modalLocalLayoutHost, modalLocalLayoutViewport }
  from './modal-local-layout-cases.ts';
import { mountReactModalLayout } from './modal-local-layout-react.mjs';
import { localModalEndIsVisible, modalLocalScrollCases, readModalLocalScroll }
  from './modal-local-scroll-cases.ts';

/** Waits for the browser to paint the opening or the physical wheel update. */
async function flushFrames(page) {
  await page.evaluate(async () => {
    for (let index = 0; index < 4; index++) await new Promise(requestAnimationFrame);
  });
}

/** Observes the same open dialog through wheel scrolling and keyboard access to the end. */
async function observe(page, sample) {
  await page.getByRole('button', { name: 'Open local Modal' }).click();
  const editor = page.getByRole('textbox', { name: 'Local draft' });
  const endControl = page.getByRole('button', { name: 'Last local control' });
  await editor.focus();
  await flushFrames(page);
  const before = await page.evaluate(readModalLocalScroll);
  const [outsidePaint] = await readModalClipPaint(page, [sample.outside]);
  assert.equal(outsidePaint, 'outside', sample.name);
  assert.ok(before.scrollRange > 120, sample.name);

  await page.mouse.move(...sample.wheelPoint);
  await page.mouse.wheel(0, 120);
  await flushFrames(page);
  const wheel = await page.evaluate(readModalLocalScroll);
  assert.ok(wheel.scrollTop > 0, sample.name);

  await page.mouse.wheel(0, 1400);
  await flushFrames(page);
  const end = await page.evaluate(readModalLocalScroll);
  const visibleAtEnd = await endControl.evaluate(localModalEndIsVisible);
  assert.equal(end.scrollTop, end.scrollRange, sample.name);

  await page.mouse.wheel(0, -1400);
  await flushFrames(page);
  const reset = await page.evaluate(readModalLocalScroll);
  assert.equal(reset.scrollTop, 0, sample.name);

  await page.keyboard.press('Tab');
  await flushFrames(page);
  const keyboard = await page.evaluate(readModalLocalScroll);
  const visibleWithKeyboard = await endControl.evaluate(localModalEndIsVisible);
  assert.ok(await endControl.evaluate(node => node === document.activeElement), sample.name);
  return { name: sample.name, before, wheel, end, keyboard, outsidePaint, visibleAtEnd, visibleWithKeyboard };
}

/** Recreates the viewport and verified upstream bundle between samples. */
async function capture(browser, scripts) {
  const frames = [];
  const { locale, timeZone: timezoneId, version } = antDesignReactReference;
  for (const sample of modalLocalScrollCases) {
    const page = await browser.newPage({ viewport: modalLocalLayoutViewport, locale, timezoneId });
    const errors = [];
    page.setDefaultTimeout(6000);
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) errors.push(message.text());
    });

    try {
      await page.setContent('<main id="fixture"></main>');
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
