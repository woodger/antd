// Records the selection of a mounted Ant Design Select as its mode changes.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import { selectModeOptions, selectModeProfiles } from './select-mode-profiles.ts';

const viewport = { width: 880, height: 660 };

/** Gives the owner responsibility for mode and leaves value uncontrolled. */
async function mount(page, scripts, profile) {
  await page.setContent('<!doctype html><div id="app"></div>');
  for (const content of scripts) await page.addScriptTag({ content });
  const version = await page.evaluate(({ profile, options }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useState } = React;

    /** Keeps the same Select mounted and records its change callbacks. */
    function Fixture() {
      const [multiple, setMultiple] = useState(false);
      const [events, setEvents] = useState([]);
      const mode = multiple ? profile.mode : undefined;
      const initial = profile.defaultValue;
      const defaultValue = multiple && initial !== undefined ? [initial] : initial;

      return h(antd.ConfigProvider, { theme: { token: { motion: false } } },
        h('button', { id: 'switch-mode', onClick: () => setMultiple(!multiple) }, 'Change mode'),
        h(antd.Select, {
          id: 'mode-choice', mode, defaultValue, labelInValue: profile.labelInValue,
          options, showSearch: {}, virtual: false, style: { width: 240 },
          onChange: value => setEvents(previous => [...previous, value])
        }),
        h('output', {}, JSON.stringify(events)));
    }

    ReactDOM.flushSync(() => ReactDOM.createRoot(document.getElementById('app')).render(h(Fixture)));
    return antd.version;
  }, { profile, options: selectModeOptions });
  assert.equal(version, antDesignReactReference.version);
}

/** Reads visible labels, option selection, popup state, and emitted values after a render. */
async function observe(page) {
  await page.evaluate(() => new Promise(resolve =>
    requestAnimationFrame(() => requestAnimationFrame(resolve))));

  return page.evaluate(() => {
    const field = document.getElementById('mode-choice');
    const root = field.closest('.ant-select');
    const open = field.getAttribute('aria-expanded') === 'true';
    const labels = Array.from(root.querySelectorAll('.ant-select-selection-item-content'),
      item => item.textContent);
    const single = root.querySelector('.ant-select-content-has-value');
    if (single) labels.push(single.textContent);

    const list = document.getElementById(field.getAttribute('aria-controls'));
    const selected = open ? Array.from(list.querySelectorAll('[role="option"][aria-selected="true"]'),
      option => option.textContent) : null;
    return { open, labels, selected, changes: JSON.parse(document.querySelector('output').textContent) };
  });
}

/** Runs mode changes without moving focus to the owner control or remounting the field. */
async function capture(browser, scripts) {
  const { locale, timeZone: timezoneId } = antDesignReactReference;
  const cases = [];
  for (const profile of selectModeProfiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId, reducedMotion: 'reduce' });
    page.setDefaultTimeout(8000);
    const diagnostics = [];
    page.on('pageerror', error => diagnostics.push(error.message));
    page.on('console', message => {
      if (['error', 'warning'].includes(message.type())) diagnostics.push(message.text().split('\n')[0]);
    });
    try {
      await mount(page, scripts, profile);
      const open = () => page.locator('#app .ant-select').click({ position: { x: 90, y: 15 } });
      const pick = name => page.getByRole('option', { name, exact: true }).click();
      const switchMode = () => page.locator('#switch-mode').evaluate(button => button.click());

      await open();
      if (profile.defaultValue === undefined) {
        await pick(profile.first);
        await open();
      }
      const before = await observe(page);

      await switchMode();
      const switched = await observe(page);
      await pick('Bravo');
      const added = await observe(page);

      await switchMode();
      const single = await observe(page);
      await switchMode();
      const restored = await observe(page);

      await switchMode();
      await pick(profile.first);
      const replaced = await observe(page);
      await switchMode();
      const retained = await observe(page);
      cases.push({ name: profile.name, before, switched, added, single, restored, replaced, retained,
        diagnostics });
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
