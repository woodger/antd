// Records how an opaque React caption and separate authored children affect Button spacing.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  buttonSpacingProfiles, buttonSpacingStates, readButtonSpacing
} from './button-spacing-cases.ts';

/** Mounts the same text parts and Button states as the Svelte fixture. */
async function mount(page, scripts, profile) {
  await page.setContent('<!doctype html><main id="probe"></main>');
  for (const content of scripts) await page.addScriptTag({ content });

  const version = await page.evaluate(({ profile, states }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: element, useState } = React;

    /** Supplies independently authored parts when both are passed directly to Button. */
    function Part({ position, value }) {
      return element('span', { 'data-spacing-part': position }, value);
    }

    /** Supplies two rendered elements as a single opaque child. */
    function Caption({ last }) {
      return element('span', null,
        element(Part, { position: 'first', value: '确' }),
        element(Part, { position: 'last', value: last }));
    }

    /** Changes the current props independently of the rendered caption components. */
    function Fixture() {
      const [phase, setPhase] = useState(0);
      const state = states[phase];
      const last = state.last ?? '定';
      const caption = element(Caption, { last });
      const label = state.separate ? [
        element(Part, { key: 'first', position: 'first', value: '确' }),
        null,
        element(Part, { key: 'last', position: 'last', value: last })
      ]
        : profile.link ? [[null, caption, false]] : caption;
      const icon = state.icon
        ? element('span', { 'data-spacing-icon': true, 'aria-hidden': true }, '+') : undefined;

      return element(antd.ConfigProvider, { theme: { token: { motion: false } },
        direction: profile.link ? 'rtl' : 'ltr', button: { autoInsertSpace: state.providerSpace } },
        element(antd.Button, { id: 'spacing-action', 'data-spacing-phase': state.id,
          href: profile.link ? '#details' : undefined, prefixCls: profile.prefix,
          icon, type: state.type, loading: state.loading, autoInsertSpace: state.localSpace
        }, label),
        element('button', { id: 'spacing-next', onClick: () => setPhase(phase + 1) }, 'Update'));
    }

    const root = ReactDOM.createRoot(document.getElementById('probe'));
    ReactDOM.flushSync(() => root.render(element(Fixture)));
    return antd.version;
  }, { profile, states: buttonSpacingStates });
  assert.equal(version, antDesignReactReference.version);
}

/** Lets the text effect and any loading update reach the rendered button. */
function settle(page) {
  return page.evaluate(() => new Promise(resolve => {
    requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  }));
}

/** Collects the label, class, loading and computed spacing after each owner update. */
async function capture(browser, scripts) {
  const cases = {};
  for (const profile of buttonSpacingProfiles) {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['error', 'warning'].includes(message.type())) errors.push(message.text());
    });

    try {
      await mount(page, scripts, profile);
      const button = page.locator('#spacing-action');
      const frames = {};
      for (const [index, state] of buttonSpacingStates.entries()) {
        if (index) await page.locator('#spacing-next').dispatchEvent('click');
        await button.and(page.locator(`[data-spacing-phase="${state.id}"]`)).waitFor();
        await settle(page);
        frames[state.id] = await button.evaluate(readButtonSpacing, profile.prefix);
      }
      assert.deepEqual(errors, [], profile.id);
      cases[profile.id] = frames;
    }
    finally {
      await page.close();
    }
  }
  return cases;
}

const output = process.argv[2];
assert.ok(output, 'Pass the output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
  args: process.platform === 'linux' ? ['--enable-gpu', '--use-angle=vulkan'] : ['--enable-gpu']
});
try {
  const cases = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), cases);
  const { version, revision, archives, dayjs } = antDesignReactReference;
  const reference = { version, revision, archives, dayjs, browser: browser.version(), repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
