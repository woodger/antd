// Records the active Cascader path when one mounted picker changes selection mode.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import { cascaderModeDefault, cascaderModeOptions, cascaderModeProfiles } from './cascader-mode-data.ts';

const viewport = { width: 980, height: 640 };

/** Mounts an uncontrolled Cascader and records paths emitted by user actions. */
async function mount(page, scripts, profile) {
  await page.setContent('<!doctype html><div id="app"></div>');
  for (const content of scripts) await page.addScriptTag({ content });
  const version = await page.evaluate(({ options, initial }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useState } = React;

    /** Updates the selection mode while the same Cascader and popup stay mounted. */
    function Fixture() {
      const [multiple, setMultiple] = useState(false);
      const [changes, setChanges] = useState([]);
      const defaultValue = multiple && initial ? [initial] : initial;

      return h(antd.ConfigProvider, { theme: { token: { motion: false } } },
        h('button', { id: 'switch-mode', onClick: () => setMultiple(!multiple) }, 'Change mode'),
        h(antd.Cascader, {
          id: 'mode-path', multiple, defaultValue, options, showSearch: {}, style: { width: 240 },
          onChange: value => setChanges(previous => [...previous, value])
        }),
        h('output', {}, JSON.stringify(changes)));
    }

    ReactDOM.flushSync(() => ReactDOM.createRoot(document.getElementById('app')).render(h(Fixture)));
    return antd.version;
  }, { options: cascaderModeOptions, initial: profile === 'selected-path' ? cascaderModeDefault : undefined });
  assert.equal(version, antDesignReactReference.version);
}

/** Reads active rows in the visible columns and the committed selection. */
async function observe(page) {
  await page.evaluate(() => new Promise(resolve =>
    requestAnimationFrame(() => requestAnimationFrame(resolve))));

  return page.evaluate(() => {
    const editor = document.getElementById('mode-path');
    const open = editor.getAttribute('aria-expanded') === 'true';
    const active = open ? Array.from(document.querySelectorAll(
      '.ant-cascader-menu-item-active .ant-cascader-menu-item-content'
    ), row => row.textContent) : [];
    const changes = JSON.parse(document.querySelector('output').textContent);
    return { open, active, changes };
  });
}

/** Navigates to a different branch in multiple mode, then returns to single mode. */
async function capture(browser, scripts) {
  const { locale, timeZone: timezoneId } = antDesignReactReference;
  const cases = [];
  for (const profile of cascaderModeProfiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId, reducedMotion: 'reduce' });
    page.setDefaultTimeout(8000);
    const diagnostics = [];
    page.on('pageerror', error => diagnostics.push(error.message));
    page.on('console', message => {
      if (['error', 'warning'].includes(message.type())) diagnostics.push(message.text().split('\n')[0]);
    });
    try {
      await mount(page, scripts, profile);
      const switchMode = () => page.locator('#switch-mode').evaluate(button => button.click());
      const pick = label => page.locator('.ant-cascader-menu-item-content')
        .getByText(label, { exact: true }).click();

      await page.locator('#app .ant-select').click({ position: { x: 100, y: 15 } });
      const before = await observe(page);
      await switchMode();
      await pick('South');
      if (profile === 'selected-path') await pick('West');
      const multiple = await observe(page);

      await switchMode();
      const single = await observe(page);

      let confirmed = null;
      if (profile === 'selected-path') {
        await page.locator('#mode-path').press('Enter');
        confirmed = await observe(page);
      }
      cases.push({ profile, before, multiple, single, confirmed, diagnostics });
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
  const reference = { ...antDesignReactReference, browser: browser.version(), viewport, repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
