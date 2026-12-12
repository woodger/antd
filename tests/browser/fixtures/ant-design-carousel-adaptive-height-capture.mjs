// Captures adaptive height with local edits in the published React Carousel and Slick runtime.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  carouselHeightEdits, carouselHeightProfiles, carouselHeightSpeed, initialCarouselHeights,
  observeCarouselHeight, observeCarouselHeightMotion
} from '../carousel/carousel-adaptive-height-driver.ts';

const viewport = { width: 1100, height: 780 };
const { locale, timeZone, version } = antDesignReactReference;

/** Renders the same height updates inside React's authored children. */
function mount({ mode, initialHeights, edits, speed }) {
  const { createElement: h, useRef, useState } = React;

  /** Keeps the slides and local input instances in place across owner updates. */
  function Fixture() {
    const [heights, setHeights] = useState(initialHeights);
    const [events, setEvents] = useState([]);
    const ref = useRef(null);
    const slides = heights.map((height, index) => h('div', { key: index },
      h('div', { style: { height } }, h('input', { 'aria-label': 'Slide draft ' + index }))));
    const actions = Object.entries(edits).map(([action, { index, height }]) => h('button', {
      id: action, key: action, type: 'button',
      onClick: () => setHeights(previous => previous.map((size, item) => item === index
        ? height : size))
    }, action));

    /** Isolates the second slide's transition from the initial goTo emitted by Carousel. */
    function showSecond() {
      setEvents([]);
      ref.current.goTo(1, speed === 0);
    }

    /** Records callback order while updates leave the authored editor mounted. */
    function record(event) {
      setEvents(previous => [...previous, event]);
    }

    return h('div', { id: 'adaptive-carousel', style: { width: '580px' } },
      h(antd.Carousel, {
        adaptiveHeight: mode !== 'fixed', infinite: mode === 'loop', vertical: mode === 'vertical',
        effect: mode === 'fade' ? 'fade' : 'scrollx', dots: false, speed, useCSS: speed > 0, ref,
        beforeChange: (from, to) => record(['before', from, to]),
        afterChange: index => record(['after', index])
      }, slides),
      h('div', { hidden: true }, actions,
        h('button', { id: 'go-second', type: 'button', onClick: showSecond }, 'Go second'),
        h('button', { id: 'go-first', type: 'button', onClick: () => ref.current.goTo(0, true) },
          'Go first'),
        h('output', { id: 'height-events' }, JSON.stringify(events))));
  }

  const root = ReactDOM.createRoot(document.getElementById('root'));
  ReactDOM.flushSync(() => root.render(h(Fixture)));
  return antd.version;
}

/** Runs each mode in a fresh page and rejects any runtime error or browser warning. */
async function capture(browser, scripts) {
  const cases = {};
  const motion = {};
  for (const mode of carouselHeightProfiles) {
    const speed = carouselHeightSpeed(mode);
    const page = await browser.newPage({ viewport, locale, timezoneId: timeZone });
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) errors.push(message.text());
    });

    try {
      await page.setContent('<!doctype html><body style="margin:0"><div id="root"></div></body>');
      for (const script of scripts) await page.addScriptTag({ content: script });
      assert.equal(await page.evaluate(mount, {
        mode, initialHeights: initialCarouselHeights(mode), edits: carouselHeightEdits, speed
      }), version);
      if (speed) motion[mode] = await observeCarouselHeightMotion(page, mode);
      else cases[mode] = await observeCarouselHeight(page);
      assert.deepEqual(errors, [], mode);
    }
    finally {
      await page.close();
    }
  }
  return { cases, motion };
}

const [output] = process.argv.slice(2);
assert.ok(output, 'Pass a Carousel height capture output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const traces = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), traces);
  const reference = { ...antDesignReactReference, viewport, browser: browser.version(), repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, ...traces }, null, 2) + '\n');
}
finally {
  await browser.close();
}
