// Records the pinned React shared background as each delegate supplies and clears overrides.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  backgroundSurface, createBackgroundPriorityMotion, observeBackgroundPriority,
  observeBackgroundTransfer, observeUniqueBackground, uniqueBackgroundOverride, uniqueBackgroundProfiles
} from '../popup/unique-background-driver.ts';

const viewport = { width: 960, height: 720 };
const { version, locale, timeZone } = antDesignReactReference;

/** Builds the original trigger owners and lets the tests advance their authored settings. */
function mountFixture(profile) {
  const { createElement: h, useState } = React;
  const { Avatar, ConfigProvider, Popconfirm, Popover, Slider, Tooltip, Typography } = antd;

  /** Owns the options independently of the provider that retains the background. */
  function Fixture() {
    const [stage, setStage] = useState(0);
    const [frames, setFrames] = useState([]);
    const motion = profile === 'priority' || profile === 'transfer';
    const surface = globalThis.backgroundSurface(profile, stage);
    const trigger = h('button', { id: 'unique-background-trigger', type: 'button' }, 'Trigger');

    /** Mounts the corresponding component with its native prop path. */
    function renderOwner() {
      switch (profile) {
        case 'popover': return h(Popover, { ...surface, content: 'Details' }, trigger);
        case 'popconfirm': return h(Popconfirm, surface, trigger);
        case 'slider': return h(Slider, { defaultValue: 42, tooltip: surface, style: { width: 280 } });
        case 'typography': return h(Typography.Text, {
          id: 'unique-background-trigger',
          style: { width: 100 },
          ellipsis: { tooltip: surface }
        }, 'Text that overflows the available width');
        case 'avatar': return h(Avatar.Group, { max: { count: 1, popover: surface } },
          h(Avatar, { key: 'a' }, 'A'), h(Avatar, { key: 'b' }, 'B'));
        case 'priority': {
          const popupMotion = globalThis.createBackgroundPriorityMotion(frame =>
            setFrames(current => [...current, frame]));
          return h(Tooltip, { ...surface, popupMotion }, trigger);
        }
        case 'transfer': return h('div', { style: { display: 'flex', gap: 180 } },
          h(Tooltip, { ...surface, title: 'First payload', popupMotion: { motionName: '' },
            uniqueContainerStyle: { width: 180, height: 68 } }, trigger),
          h(Tooltip, { ...surface, title: 'Second payload', popupMotion: { motionName: '' },
            uniqueContainerStyle: { width: 141, height: 44 } },
          h('button', { id: 'unique-background-next-owner', type: 'button' }, 'Next owner')));
        default: return h(Tooltip, surface, trigger);
      }
    }

    return h(ConfigProvider, { theme: { token: { motion, motionDurationSlow: '0.6s' } } },
      h('main', { style: { padding: 100 } },
        h(Tooltip.UniqueProvider, null, renderOwner()),
        h('button', { id: 'unique-background-next', onClick: () => setStage(value => value + 1) }, 'Next'),
        h('output', { id: 'unique-background-stage', hidden: true }, stage),
        h('output', { id: 'unique-background-motion', hidden: true }, JSON.stringify(frames))
      )
    );
  }

  ReactDOM.createRoot(document.getElementById('root')).render(h(Fixture));
}

/** Uses an isolated page to avoid inheriting portals and styles from the preceding owner. */
async function capture(browser, scripts, profile) {
  const page = await browser.newPage({ viewport, locale, timezoneId: timeZone });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(10000);
  try {
    await page.setContent('<div id="root"></div>');
    for (const content of scripts) {
      await page.addScriptTag({ content });
    }
    assert.equal(await page.evaluate(() => antd.version), version);
    for (const fn of [uniqueBackgroundOverride, backgroundSurface, createBackgroundPriorityMotion]) {
      await page.addScriptTag({ content: `globalThis.${fn.name} = ${fn.toString()}` });
    }
    await page.evaluate(mountFixture, profile);
    const result = profile === 'priority' ? await observeBackgroundPriority(page)
      : profile === 'transfer' ? await observeBackgroundTransfer(page)
        : await observeUniqueBackground(page, profile);
    assert.deepEqual(errors, [], profile);
    return result;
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
      throw new Error(`Could not capture the shared background for ${profile}`, { cause: error });
    }
  }

  for (const profile of uniqueBackgroundProfiles) {
    await recordProfile(profile);
  }
}
finally {
  await browser.close();
}

const reference = { ...antDesignReactReference, viewport, repeat: 2 };
const output = process.argv[2] ?? new URL('./ant-design-unique-background-reference.json', import.meta.url);
writeFileSync(output, `${JSON.stringify({ reference, cases }, null, 2)}\n`);
