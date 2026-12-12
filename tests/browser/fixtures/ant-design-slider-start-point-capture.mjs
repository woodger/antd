// Captures track geometry and interaction when Slider receives a startPoint.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';

const viewport = { width: 960, height: 720 };
const profiles = [
  { id: 'default', value: 40 },
  { id: 'zero', value: 40, startPoint: 0 },
  { id: 'above-value', value: -30, startPoint: 20 },
  { id: 'equal', value: 20, startPoint: 20 },
  { id: 'rtl', value: -30, startPoint: 40, rtl: true },
  { id: 'reverse-rtl', value: 60, startPoint: 0, rtl: true, reverse: true },
  { id: 'vertical', value: 30, startPoint: 0, vertical: true },
  { id: 'vertical-reverse', value: -20, startPoint: 20, vertical: true, reverse: true },
  { id: 'off-grid', value: 40, startPoint: 13 },
  { id: 'beyond-max', value: 40, startPoint: 140 },
  { id: 'below-min', value: -40, startPoint: -120 },
  { id: 'range', value: [-30, 50, 80], startPoint: 140 },
  { id: 'track-hidden', value: 40, startPoint: 0, track: false },
  { id: 'excluded', value: 40, startPoint: 0, included: false },
  { id: 'style-override', value: 40, startPoint: 0, override: true },
  { id: 'live', value: 20, startPoint: 0, live: true }
];

/** Updates the existing public Slider with the same value owner and new track origin. */
function renderSlider(page, profile, startPoint) {
  return page.evaluate(({ profile, startPoint }) => {
    const { React, ReactDOM, antd } = window;
    const create = React.createElement;
    const root = window.sliderRoot ??= ReactDOM.createRoot(document.getElementById('probe'));
    const events = window.sliderEvents ??= [];
    const styles = { tracks: { borderRadius: 7 }, track: profile.override ? { width: '24%' } : {} };
    ReactDOM.flushSync(() => root.render(create(antd.ConfigProvider, {
      direction: profile.rtl ? 'rtl' : 'ltr', theme: { token: { motion: false } }
    }, create(antd.Slider, {
      defaultValue: profile.value, range: Array.isArray(profile.value),
      min: -100, max: 100, step: 10, startPoint,
      orientation: profile.vertical ? 'vertical' : 'horizontal', reverse: profile.reverse,
      included: profile.included, track: profile.track, dots: true,
      marks: { '-50': '-50', 0: '0', 40: '40', 80: '80' },
      styles, style: profile.vertical ? { height: 200 } : { width: 400 },
      tooltip: { open: false },
      onChange: value => events.push(['change', value]),
      onChangeComplete: value => events.push(['complete', value])
    }))));
  }, { profile, startPoint });
}

/** Reads physical track rectangles as a fraction of the visible rail. */
function readSlider(page, vertical) {
  return page.locator('#probe').evaluate((root, vertical) => {
    const rail = root.querySelector('.ant-slider-rail').getBoundingClientRect();
    const axis = vertical ? 'top' : 'left';
    const dimension = vertical ? 'height' : 'width';

    /** Uses the same rail for both track layers, regardless of their CSS side. */
    function readTracks(selector) {
      return [...root.querySelectorAll(selector)].map(element => {
        const box = element.getBoundingClientRect();
        return [box[axis] - rail[axis], box[dimension]]
          .map(size => Math.round(size / rail[dimension] * 10000) / 100);
      });
    }

    return {
      segment: readTracks('.ant-slider-track'),
      aggregate: readTracks('.ant-slider-tracks'),
      values: [...root.querySelectorAll('[role="slider"]')]
        .map(element => Number(element.getAttribute('aria-valuenow'))),
      marks: [...root.querySelectorAll('.ant-slider-mark-text-active')]
        .map(element => element.textContent),
      activeDots: root.querySelectorAll('.ant-slider-dot-active').length,
      focused: root.contains(document.activeElement),
      events: window.sliderEvents
    };
  }, Boolean(vertical));
}

/** Captures updates during a held key with the original focus and value. */
async function observe(page, profile) {
  await renderSlider(page, profile, profile.startPoint);
  const frames = [{ step: 'initial', ...await readSlider(page, profile.vertical) }];
  if (!profile.live) return frames;

  await page.getByRole('slider').focus();
  await page.keyboard.down('ArrowRight');
  frames.push({ step: 'keydown', ...await readSlider(page, profile.vertical) });
  await renderSlider(page, profile, -30);
  frames.push({ step: 'move-origin', ...await readSlider(page, profile.vertical) });
  await page.keyboard.up('ArrowRight');
  frames.push({ step: 'keyup', ...await readSlider(page, profile.vertical) });
  await renderSlider(page, profile, undefined);
  frames.push({ step: 'reset-origin', ...await readSlider(page, profile.vertical) });

  return frames;
}

/** Verifies every profile in a fresh page with the published React and Ant Design UMD scripts. */
async function capture(browser, scripts) {
  const { version, locale, timeZone: timezoneId } = antDesignReactReference;
  const cases = [];
  for (const profile of profiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (message.type() === 'warning' || message.type() === 'error') errors.push(message.text());
    });
    try {
      await page.setContent('<div id="probe" style="margin:60px"></div>');
      for (const content of scripts) await page.addScriptTag({ content });
      assert.equal(await page.evaluate(() => window.antd.version), version);
      cases.push({ profile, frames: await observe(page, profile) });
      assert.deepEqual(errors, [], profile.id);
    }
    finally {
      await page.close();
    }
  }
  return cases;
}

const output = process.argv[2];
assert.ok(output, 'Pass the reference output path');
const { version, revision, archives, locale, timeZone } = antDesignReactReference;
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
  args: process.platform === 'linux' ? ['--enable-gpu', '--use-angle=vulkan'] : ['--enable-gpu']
});
try {
  const cases = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), cases);
  const reference = {
    version, revision, archiveSha256: archives[2].sha256, locale, timeZone, viewport, repeat: 2
  };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
