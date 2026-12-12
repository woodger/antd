// Captures Carousel slide changes with grouped and separately committed commands.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';

const viewport = { width: 1100, height: 780 };
const speed = 400;
const time = new Date('2026-01-01T00:00:00Z');

/** Mounts four slides and records callbacks without causing another React render. */
async function mount(page, scripts) {
  await page.clock.install({ time });
  await page.clock.pauseAt(time);
  await page.setContent('<!doctype html><section style="width:600px"></section><output></output>');
  for (const content of scripts) await page.addScriptTag({ content });

  const version = await page.evaluate(speed => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h } = React;
    const events = document.querySelector('output');
    const slides = ['A', 'B', 'C', 'D'].map(letter =>
      h('div', { key: letter, style: { height: 96 } }, 'Slide ' + letter));

    /** Sends notifications to the ledger outside the React tree. */
    function record(event) {
      events.textContent += events.textContent ? '|' + event : event;
    }

    ReactDOM.flushSync(() => ReactDOM.createRoot(document.querySelector('section')).render(
      h(antd.Carousel, {
        arrows: true, speed,
        beforeChange: (from, to) => record('before:' + from + ':' + to),
        afterChange: slide => record('after:' + slide)
      }, slides)
    ));
    return antd.version;
  }, speed);
  assert.equal(version, antDesignReactReference.version);

  await page.clock.runFor(800);
  await page.locator('output').evaluate(ledger => { ledger.textContent = ''; });
}

/** Reads the active rendered slide and callbacks after a clock step. */
async function observe(page) {
  const current = await page.locator('.slick-current').getAttribute('data-index');
  const eventText = await page.locator('output').textContent();
  return { current, events: eventText.split('|').filter(Boolean) };
}

/** Sends three next commands, grouping the first two in one task when requested. */
async function capture(browser, scripts, grouped) {
  const page = await browser.newPage({ viewport });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    await mount(page, scripts);
    const next = page.locator('.slick-next');

    if (grouped) {
      await next.evaluate(button => {
        button.click();
        button.click();
      });
    }
    else {
      await next.evaluate(button => button.click());
      await page.clock.runFor(32);
      await next.evaluate(button => button.click());
    }
    await page.clock.runFor(32);
    const afterTwo = await observe(page);

    await next.evaluate(button => button.click());
    await page.clock.runFor(32);
    const afterThree = await observe(page);
    await page.clock.runFor(500);
    const settled = await observe(page);
    return { afterTwo, afterThree, settled, errors };
  }
  finally {
    await page.close();
  }
}

const output = process.argv[2];
assert.ok(output, 'Pass the reference output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const separate = await capture(browser, scripts, false);
  const grouped = await capture(browser, scripts, true);
  assert.deepEqual(await capture(browser, scripts, false), separate);
  assert.deepEqual(await capture(browser, scripts, true), grouped);
  const reference = { ...antDesignReactReference, browser: browser.version(), viewport, speed, repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, separate, grouped }, null, 2) + '\n');
}
finally {
  await browser.close();
}
