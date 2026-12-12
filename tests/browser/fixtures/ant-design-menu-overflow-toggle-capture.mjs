// Measures focus and open-key requests when horizontal overflow changes in the official React build.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';

const viewport = { width: 1440, height: 1000 };
const width = 190;
const profiles = ['command', 'indicator'];

/** Mounts a horizontal Menu with enough items to overflow and a separate container for the popup. */
async function mount(page, scripts) {
  await page.setContent('<div id="mount"></div><div id="portals"></div>');
  for (const content of scripts) await page.addScriptTag({ content });

  const version = await page.evaluate(width => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h } = React;
    const mount = document.getElementById('mount');
    const portals = document.getElementById('portals');
    const root = ReactDOM.createRoot(mount);
    const items = [
      { key: 'first', label: 'First', style: { width: 80 } },
      { key: 'blocked', label: 'Blocked', disabled: true, style: { width: 96 } },
      { key: 'branch', label: 'Branch', style: { width: 104 },
        children: [{ key: 'child', label: 'Child' }] },
      { key: 'last', label: 'Last', style: { width: 76 }, className: 'sample-last' }
    ];
    const requests = [];

    /** Applies the owner's update without an input click that would move focus first. */
    function setOverflowDisabled(disabledOverflow) {
      ReactDOM.flushSync(() => root.render(h(antd.ConfigProvider, {
        theme: { token: { motion: false } }
      }, h(antd.Menu, {
        mode: 'horizontal',
        'aria-label': 'Overflow study',
        triggerSubMenuAction: 'click',
        style: { width },
        items,
        disabledOverflow,
        getPopupContainer: () => portals,
        overflowedIndicatorPopupClassName: 'sample-popup',
        onOpenChange: keys => requests.push(keys)
      }))));
    }

    setOverflowDisabled(false);
    const originalRow = mount.querySelector('.sample-last');
    window.overflowStudy = {
      setOverflowDisabled,
      /** Records actual focus and whether the measurement row was reused. */
      snapshot() {
        const active = document.activeElement;
        return {
          focused: active === document.body ? 'body'
            : active.closest('.ant-menu-overflow-item-rest') ? 'indicator'
              : active.textContent.trim(),
          focusedInPopup: portals.contains(active),
          rootRowReused: originalRow === mount.querySelector('.sample-last'),
          openChanges: [...requests]
        };
      }
    };
    return antd.version;
  }, width);
  assert.equal(version, antDesignReactReference.version);
}

/** Opens the list or focuses its closed indicator before changing the public prop twice. */
async function observe(page, profile) {
  const menu = page.getByRole('menu', { name: 'Overflow study', exact: true });
  const indicator = menu.getByRole('menuitem', { name: 'ellipsis', exact: true });
  const command = page.locator('.sample-popup').getByRole('menuitem', { name: 'Last', exact: true });
  if (profile === 'command') {
    await indicator.click();
    await command.focus();
  }
  else {
    await indicator.focus();
  }
  const initial = await page.evaluate(() => window.overflowStudy.snapshot());

  await page.evaluate(() => window.overflowStudy.setOverflowDisabled(true));
  await menu.getByRole('menuitem', { name: 'Last', exact: true }).waitFor();
  const disabled = await page.evaluate(() => window.overflowStudy.snapshot());

  await page.evaluate(() => window.overflowStudy.setOverflowDisabled(false));
  await indicator.waitFor();
  if (profile === 'command') await command.waitFor();
  const restored = await page.evaluate(() => window.overflowStudy.snapshot());
  return { initial, disabled, restored };
}

/** Runs each profile on a fresh page and rejects browser errors and warnings. */
async function capture(browser, scripts) {
  const { locale, timeZone: timezoneId } = antDesignReactReference;
  const cases = {};
  for (const profile of profiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId });
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) errors.push(message.text());
    });
    try {
      await mount(page, scripts);
      cases[profile] = await observe(page, profile);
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
  const reference = {
    ...antDesignReactReference, viewport, width, browser: browser.version(), repeat: 2
  };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
