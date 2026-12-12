// Measures the current Slider orientation props in the published Ant Design React build.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import { readSliderOrientation, sliderOrientationCases } from './slider-orientation-cases.ts';

/** Changes both controls through the same inputs without remounting their handles. */
function renderSliders(target, cases) {
  const { React, ReactDOM, antd } = window;
  const h = React.createElement;

  function Fixture() {
    const [phase, setPhase] = React.useState(0);
    const common = {
      ...cases[phase],
      tooltip: { open: false },
      classNames: ({ props }) => ({
        root: `probe-orientation-${props.orientation ?? 'unset'} probe-vertical-${props.vertical}`
      })
    };

    return h('main', { 'data-orientation-phase': phase },
      h('button', { type: 'button', onClick: () => setPhase(phase + 1) }, 'Change Slider orientation'),
      h(antd.ConfigProvider, { direction: 'rtl' },
        h(antd.Slider, { ...common, defaultValue: 30, ariaLabelForHandle: 'Single handle' }),
        h(antd.Slider, { ...common, range: true, defaultValue: [15, 75],
          ariaLabelForHandle: ['Range start', 'Range end'] })));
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
  const page = await browser.newPage({ locale: 'en-US', timezoneId: 'UTC' });
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.setContent('<!doctype html><html lang="en"><body><div id="root"></div></body></html>');
  for (const content of loadAntDesignReactScripts()) {
    await page.addScriptTag({ content });
  }
  assert.equal(await page.evaluate(() => window.antd.version), version);
  await page.locator('#root').evaluateHandle(renderSliders, sliderOrientationCases);
  const frames = [await page.evaluate(readSliderOrientation)];
  const keyValues = [];
  const change = page.getByRole('button', { name: 'Change Slider orientation', exact: true });
  const end = page.getByRole('slider', { name: 'Range end', exact: true });
  const original = await end.elementHandle();
  await end.focus();

  for (const phase of sliderOrientationCases.keys()) {
    if (phase === 0) continue;
    await change.dispatchEvent('click');
    await page.locator(`[data-orientation-phase="${phase}"]`).waitFor();
    frames.push(await page.evaluate(readSliderOrientation));

    if (phase === 1 || phase === 2) {
      await end.press('ArrowRight');
      keyValues.push({ phase, value: await end.getAttribute('aria-valuenow') });
    }
  }

  const retained = await end.evaluate((node, previous) => ({
    node: node === previous, focus: document.activeElement === node
  }), original);
  assert.deepEqual(errors, []);
  const result = { version, revision, frames, keyValues, retained };
  writeFileSync(process.argv[2], JSON.stringify(result, null, 2) + '\n');
  console.log(`Measured Slider orientation for ${frames.length} prop combinations and two modes.`);
}
finally {
  await browser.close();
}
