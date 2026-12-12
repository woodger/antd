// Records focus-loss requests from the published Ant Design React Slider.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import {
  observeSliderBlurLifetime, sliderBlurProfiles
} from '../slider/slider-blur-lifetime-driver.ts';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';

/** Mounts a Slider whose owner changes tooltip options in the blur handler. */
function mountProfile(target, profile) {
  const { React, ReactDOM, antd } = window;
  const h = React.createElement;

  /** Emits the callback trace outside component state so it remains readable on removal. */
  function record(detail) {
    document.dispatchEvent(new CustomEvent('slider-blur-entry', { detail }));
  }

  /** Supplies replacement settings and listener in the same event as the blur. */
  function Fixture() {
    const [revision, setRevision] = React.useState(0);
    const [mounted, setMounted] = React.useState(true);
    const tooltip = {
      open: true,
      trigger: [],
      hideAction: revision === 0 ? ['focus'] : [],
      blurDelay: revision === 0 ? profile.delay : 0,
      onOpenChange: next => record(['request', revision, next])
    };
    const control = h(antd.Slider, {
      range: profile.range,
      defaultValue: profile.range ? [25, 75] : 25,
      ariaLabelForHandle: profile.range ? ['Blur handle', 'Second handle'] : 'Blur handle',
      tooltip,
      onBlur: event => {
        if (profile.action === 'remove') return;
        record(['blur', revision, Boolean(event.relatedTarget)]);
        ReactDOM.flushSync(() => setRevision(1));
      },
      onChange: next => {
        if (profile.action !== 'remove') return;
        record(['change', revision, next]);
        ReactDOM.flushSync(() => setMounted(false));
      }
    });

    return h(antd.ConfigProvider, { theme: { token: { motion: false } } },
      h('main', { 'data-slider-blur-fixture': '' },
        h('button', { id: 'slider-blur-outside', type: 'button' }, 'Next focus target'),
        h('button', {
          type: 'button', onClick: () => { ReactDOM.flushSync(() => setRevision(1)); }
        }, 'Replace blur settings'),
        mounted ? control : null));
  }

  const root = ReactDOM.createRoot(target);
  ReactDOM.flushSync(() => root.render(h(Fixture)));
  return root;
}

const { version, revision } = antDesignReactReference;
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
  args: process.platform === 'linux' ? ['--enable-gpu', '--use-angle=vulkan'] : ['--enable-gpu']
});

try {
  const scripts = loadAntDesignReactScripts();
  const cases = [];

  for (const profile of sliderBlurProfiles) {
    const page = await browser.newPage({ locale: 'en-US', timezoneId: 'UTC' });
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.setContent('<!doctype html><html lang="en"><body><div id="root"></div></body></html>');
    for (const content of scripts) {
      await page.addScriptTag({ content });
    }
    assert.equal(await page.evaluate(() => window.antd.version), version);
    await page.locator('#root').evaluateHandle(mountProfile, profile);

    const observation = await observeSliderBlurLifetime(page, profile);

    assert.deepEqual(errors, [], profile.id);
    cases.push({ id: profile.id, observation });
    await page.context().close();
  }

  writeFileSync(process.argv[2], JSON.stringify({ version, revision, cases }, null, 2) + '\n');
  console.log(`Measured ${cases.length} Slider blur and removal cases.`);
}
finally {
  await browser.close();
}
