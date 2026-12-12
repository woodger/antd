// Captures the autoplay state while focus leaves a Carousel after pauseOnFocus changes.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';

const viewport = { width: 1100, height: 780 };
const time = new Date('2026-01-01T00:00:00Z');
const autoplaySpeed = 1000;

/** Starts autoplay with focus pausing enabled on the mounted slider. */
async function mount(page, scripts) {
  await page.clock.install({ time });
  await page.clock.pauseAt(time);
  await page.setContent('<!doctype html><main style="width:600px"></main>');
  for (const content of scripts) await page.addScriptTag({ content });

  const version = await page.evaluate(autoplaySpeed => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useState } = React;
    window.carousel = React.createRef();
    const slides = ['A', 'B', 'C', 'D'].map(letter =>
      h('div', { key: letter, style: { height: 96 } }, 'Slide ' + letter));

    /** Changes only pauseOnFocus so the focus owner can remain on the same slide. */
    function Fixture() {
      const [pauseOnFocus, setPauseOnFocus] = useState(true);
      return h(React.Fragment, null,
        h('button', { id: 'owner', onClick: () => setPauseOnFocus(false) }, 'Disable focus pause'),
        h(antd.Carousel, {
          ref: window.carousel, autoplay: true, autoplaySpeed, speed: 120,
          pauseOnHover: false, pauseOnFocus
        }, slides));
    }

    ReactDOM.flushSync(() => ReactDOM.createRoot(document.querySelector('main')).render(h(Fixture)));
    return antd.version;
  }, autoplaySpeed);
  assert.equal(version, antDesignReactReference.version);
  await page.clock.runFor(500);
}

/** Reads playback through the public ref and records whether the slide retains focus. */
async function observe(page) {
  return page.evaluate(() => {
    const { autoplaying, currentSlide } = window.carousel.current.innerSlider.state;
    const focused = document.activeElement.matches('.slick-slide');
    return { autoplaying, currentSlide, focused };
  });
}

/** Turns the focus option off in place, then moves focus and advances one autoplay interval. */
async function capture(browser, scripts) {
  const page = await browser.newPage({ viewport });
  try {
    await mount(page, scripts);
    const initial = await observe(page);
    await page.locator('.slick-current').focus();
    const focused = await observe(page);

    const owner = page.locator('#owner');
    await owner.evaluate(button => button.click());
    const disabled = await observe(page);
    await owner.focus();
    const blurred = await observe(page);

    await page.clock.runFor(autoplaySpeed + 50);
    const advanced = await observe(page);
    return { initial, focused, disabled, blurred, advanced };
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
  const frames = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), frames);
  const reference = { ...antDesignReactReference, browser: browser.version(), viewport, autoplaySpeed, repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, frames }, null, 2) + '\n');
}
finally {
  await browser.close();
}
