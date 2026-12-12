// Records public Tabs visibility callbacks in the official Ant Design distribution.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import { tabsMorePointerProfiles, tabsMoreShadowHostId } from './tabs-more-runtime-presets.ts';
import { observeTabsMorePointer } from '../tabs/tabs-more-pointer-driver.ts';

/** Mounts the verified React package with the raw More options used by the Svelte fixture. */
async function mount(page, scripts, profile) {
  await page.setContent('<!doctype html><div id="app"></div>');
  for (const content of scripts) {
    await page.addScriptTag({ content });
  }

  const actual = await page.evaluate(({ profile, shadowHostId }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: element, useState } = React;
    const items = Array.from({ length: 10 }, (_, index) => ({
      key: String(index), label: `Tab ${index + 1}`, disabled: index === 2
    }));

    /** Looks up the author-supplied container after the driver creates the host. */
    function portaledContainer(trigger) {
      const document = trigger.ownerDocument;
      const shadow = document.getElementById(shadowHostId)?.shadowRoot;
      return shadow?.querySelector('[data-more-portal]') ?? document.body;
    }

    /** Accepts visibility only in the controlled profiles and mirrors the portaled editor. */
    function Fixture() {
      const [visible, setVisible] = useState(false);
      const [value, setValue] = useState('a');
      const more = {
        icon: 'Runtime More', trigger: 'click', ...profile.more,
        ...(profile.controlled ? { visible } : {})
      };
      if (profile.undefinedEnterDelay) more.mouseEnterDelay = undefined;
      if (profile.shadowPortal) more.getPopupContainer = portaledContainer;
      if (profile.externalNestedPortal) {
        more.overlay = element(antd.Select, {
          'aria-label': 'Portaled More choice', virtual: false, value, style: { width: 150 },
          options: [{ value: 'a', label: 'Alpha' }, { value: 'b', label: 'Beta' }],
          getPopupContainer: portaledContainer,
          onChange: setValue
        });
      }

      /** Signals delivery without relying on when either framework updates the DOM. */
      more.onVisibleChange = next => {
        if (profile.controlled && (next || !profile.rejectClose)) setVisible(next);
        document.dispatchEvent(new CustomEvent('tabs-more-visibility-request', { detail: next }));
      };

      return element(antd.ConfigProvider, { theme: { token: { motion: false } } },
        element('input', { 'aria-label': 'Runtime More outside' }),
        element('div', { style: { width: 360, marginTop: 240 } },
          element(antd.Tabs, { items, more })),
        profile.externalNestedPortal && element('output', { 'aria-label': 'Portaled More value' }, value));
    }

    const root = ReactDOM.createRoot(document.getElementById('app'));
    ReactDOM.flushSync(() => root.render(element(Fixture)));
    return antd.version;
  }, { profile, shadowHostId: tabsMoreShadowHostId });

  assert.equal(actual, antDesignReactReference.version);
}

/** Uses a fresh document for each profile and checks browser diagnostics. */
async function capture(browser, scripts) {
  const { locale, timeZone: timezoneId } = antDesignReactReference;
  const cases = {};
  for (const profile of tabsMorePointerProfiles) {
    const page = await browser.newPage({
      viewport: { width: 1200, height: 1000 }, hasTouch: true, locale, timezoneId
    });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) errors.push(message.text());
    });

    try {
      await mount(page, scripts, profile);
      cases[profile.name] = await observeTabsMorePointer(page, profile);
      assert.deepEqual(errors, [], profile.name);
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
