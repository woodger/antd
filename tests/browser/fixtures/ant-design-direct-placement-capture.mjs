// Captures direct Trigger placement overrides in the pinned React UMD without replacing its solver.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  describeDirectPlacement, directPlacementOptions, directPlacementProfiles, directPlacementSurface,
  observeDirectHandoff, observeDirectPlacement, placementAlignmentClass
} from '../popup/direct-placement-driver.ts';

const viewport = { width: 960, height: 640 };
const { version, locale, timeZone } = antDesignReactReference;

/** Mounts the original components around the same dimensions and controlled open state. */
function mountFixture(profile) {
  const { createElement: h, useState } = React;
  const { ConfigProvider, Popconfirm, Popover, Slider, Tooltip, Typography } = antd;

  /** Changes the authored props while the Trigger continues to own layout. */
  function Fixture() {
    const [stage, setStage] = useState(0);
    const [open, setOpen] = useState(false);
    const { family } = globalThis.describeDirectPlacement(profile);
    const surface = globalThis.directPlacementSurface(profile, stage, open);
    const style = { width: 100, height: 28, boxSizing: 'border-box' };
    const trigger = h('button', { id: 'direct-placement-anchor', type: 'button', style }, 'Anchor');

    /** Selects the source delegate and keeps its authored trigger attached. */
    function renderComponent() {
      if (profile === 'handoff') {
        const first = globalThis.directPlacementSurface(profile, 3, open && stage === 0);
        const second = globalThis.directPlacementSurface(profile, 6, open && stage === 1);
        return h('div', { style: { display: 'flex', gap: 180 } },
          h(Tooltip, { ...first, title: 'First payload' }, trigger),
          h(Tooltip, { ...second, title: 'Second payload' },
            h('button', { id: 'direct-placement-second', style },
              'Second anchor'))
        );
      }
      switch (family) {
        case 'popover': return h(Popover, { ...surface, content: 'Details' }, trigger);
        case 'popconfirm': return h(Popconfirm, surface, trigger);
        case 'slider': return h(Slider, { defaultValue: 40, tooltip: surface, style: { width: 300 } });
        case 'typography': return h(Typography.Text, {
          id: 'direct-placement-anchor',
          style: { ...style, display: 'inline-block' },
          ellipsis: { tooltip: surface }
        }, 'Text that overflows the available width');
        default: return h(Tooltip, surface, trigger);
      }
    }

    return h(ConfigProvider, { theme: { token: { motion: false } } },
      h('main', { style: { padding: 100 } },
        h('button', { id: 'direct-placement-open', onClick: () => setOpen(value => !value) }, 'Open'),
        h('button', { id: 'direct-placement-next', onClick: () => setStage(value => value + 1) }, 'Next'),
        h('section', { style: profile === 'edge'
          ? { position: 'fixed', left: 100, bottom: 12 } : { marginTop: 70 } },
          h(Tooltip.UniqueProvider, null, renderComponent()))
      )
    );
  }

  ReactDOM.createRoot(document.getElementById('root')).render(h(Fixture));
}

/** Isolates each captured owner and checks that the same verified source build was loaded. */
async function capture(browser, scripts, profile) {
  const page = await browser.newPage({ viewport, locale, timezoneId: timeZone });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(10000);
  try {
    await page.setContent('<!doctype html><style>body{margin:0}</style><div id="root"></div>');
    for (const content of scripts) {
      await page.addScriptTag({ content });
    }
    assert.equal(await page.evaluate(() => antd.version), version);
    assert.equal(await page.evaluate(() => document.compatMode), 'CSS1Compat');
    for (const fn of [
      describeDirectPlacement, directPlacementOptions, directPlacementSurface, placementAlignmentClass
    ]) {
      await page.addScriptTag({ content: `globalThis.${fn.name} = ${fn.toString()}` });
    }
    await page.evaluate(mountFixture, profile);
    const measured = profile === 'handoff' ? await observeDirectHandoff(page)
      : await observeDirectPlacement(page, profile);
    assert.deepEqual(errors, [], profile);
    return measured;
  }
  finally {
    await page.close();
  }
}

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
const cases = {};
try {
  const scripts = loadAntDesignReactScripts();

  // Record only reproducible results and identify the failing profile on error.
  async function recordProfile(profile) {
    try {
      const first = await capture(browser, scripts, profile);
      assert.deepEqual(await capture(browser, scripts, profile), first);
      cases[profile] = first;
    }
    catch (error) {
      throw new Error(`Could not capture direct placement for ${profile}`, { cause: error });
    }
  }

  for (const profile of directPlacementProfiles) {
    await recordProfile(profile);
  }
}
finally {
  await browser.close();
}

const reference = { ...antDesignReactReference, viewport, repeat: 2 };
const output = process.argv[2] ?? new URL('./ant-design-direct-placement-reference.json', import.meta.url);
writeFileSync(output, `${JSON.stringify({ reference, cases }, null, 2)}\n`);
