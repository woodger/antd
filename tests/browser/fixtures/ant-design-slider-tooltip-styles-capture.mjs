// Captures public Slider tooltip styles from the verified Ant Design React UMD release.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import {
  getSliderTooltipOptions, observeSliderTooltipStyles, sliderTooltipStyleProfiles, sliderTooltipTheme
} from '../slider/slider-tooltip-styles-driver.ts';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';

const { version, locale, timeZone } = antDesignReactReference;
const viewport = { width: 1120, height: 640 };

/** Mounts the official Slider with the common provider and phase-specific tooltip styles. */
function mountFixture(profile) {
  const { createElement: h, useState } = React;
  const { ConfigProvider, Slider } = antd;

  /** Changes styles and visibility while retaining the Slider's uncontrolled value. */
  function Fixture() {
    const [phase, setPhase] = useState(0);
    const range = profile.endsWith('-range');
    const tooltip = getOptions(profile, phase);

    return h(ConfigProvider, { tooltip: provider, theme: { token: { motion: false } } },
      h('button', { id: 'probe-update', onClick: () => setPhase(value => value + 1) }, 'Update'),
      h(Slider, { range, defaultValue: range ? [25, 75] : 25, tooltip,
        style: { width: 320, margin: 100 } }));
  }

  const root = ReactDOM.createRoot(document.getElementById('root'));
  ReactDOM.flushSync(() => root.render(h(Fixture)));
}

/** Captures each profile using the same gestures and DOM observations as the package test. */
async function capture(browser, scripts) {
  const cases = {};
  for (const profile of sliderTooltipStyleProfiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId: timeZone, reducedMotion: 'reduce' });
    page.setDefaultTimeout(6000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) errors.push(message.text());
    });

    try {
      await page.setContent('<main id="root"></main>');
      for (const content of scripts) await page.addScriptTag({ content });
      assert.equal(await page.evaluate(() => antd.version), version);
      await page.addScriptTag({ content: `const getOptions = ${getSliderTooltipOptions};
        const provider = ${JSON.stringify(sliderTooltipTheme)};
        (${mountFixture})(${JSON.stringify(profile)});` });
      cases[profile] = await observeSliderTooltipStyles(page, profile);
      assert.deepEqual(errors, [], profile);
    }
    finally {
      await page.close();
    }
  }
  return cases;
}

const output = process.argv[2];
assert.ok(output, 'Pass the reference output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const cases = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), cases);

  const reference = { ...antDesignReactReference, viewport, browser: browser.version(), repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
