// Records touch disclosure and callback order from the pinned React build.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  menuTouchProfiles, observeMenuTouch, pauseMenuTouchClock
} from '../menu/menu-touch-driver.ts';

const { version, locale, timeZone } = antDesignReactReference;
const viewport = { width: 1050, height: 760 };

/** Mounts the public Menu and Dropdown with the same handlers and controls as the Svelte fixture. */
function mountFixture(profile) {
  const { React, ReactDOM, antd } = window;
  const { createElement: h, useState } = React;
  const { ConfigProvider, Dropdown, Menu } = antd;

  /** Keeps the event log mounted when the owner removes the menu. */
  function Fixture() {
    const [events, setEvents] = useState([]);
    const [mounted, setMounted] = useState(true);

    /** Records the open request before the optional synchronous owner update. */
    function onOpenChange(keys) {
      setEvents(previous => [...previous, ['open', keys]]);
      if (profile.removeOnOpen) ReactDOM.flushSync(() => setMounted(false));
    }

    /** Records the title click separately from the open request. */
    function onTitleClick({ key }) {
      setEvents(previous => [...previous, ['title', key]]);
    }

    const menu = {
      items: [{
        key: 'branch', label: 'Branch', disabled: profile.disabled, onTitleClick,
        children: [{ key: 'leaf', label: 'Leaf' }, {
          key: 'nested', label: 'Nested', onTitleClick,
          children: [{ key: 'nested-leaf', label: 'Nested leaf' }]
        }]
      }, { key: 'other', label: 'Other' }],
      triggerSubMenuAction: profile.trigger,
      openKeys: profile.openKeys,
      multiple: profile.multiple,
      subMenuOpenDelay: profile.zeroDelay ? 0 : undefined,
      subMenuCloseDelay: profile.zeroDelay ? 0 : undefined,
      onOpenChange,
      onClick: ({ key }) => setEvents(previous => [...previous, ['click', key]])
    };
    const content = profile.dropdown ? h(Dropdown, {
      trigger: ['click'], menu,
      onOpenChange: (open, { source }) => setEvents(previous => [
        ...previous, ['dropdown', open, source]
      ])
    }, h('button', { type: 'button' }, 'Commands')) : h(Menu, { ...menu, mode: profile.mode });

    return h(ConfigProvider, {
      theme: { token: { motion: false } },
      getPopupContainer: profile.portal ? () => document.getElementById('menu-touch-portal') : undefined
    },
    h('button', { type: 'button' }, 'Outside'),
    mounted && h('div', { id: 'menu-touch-owner', style: { width: 320, margin: '60px 120px' } },
      content),
    h('div', { id: 'menu-touch-portal' }),
    h('output', { id: 'menu-touch-events' }, JSON.stringify(events)));
  }

  const root = ReactDOM.createRoot(document.getElementById('root'));
  ReactDOM.flushSync(() => root.render(h(Fixture)));
}

/** Isolates the pointer and timers for each profile. */
async function capture(browser, scripts) {
  const cases = {};
  for (const profile of menuTouchProfiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId: timeZone, hasTouch: true });
    page.setDefaultTimeout(7500);
    const messages = [];
    page.on('pageerror', error => messages.push(error.message));
    page.on('console', event => {
      if (event.type() === 'error' || event.type() === 'warning') messages.push(event.text());
    });
    try {
      await page.setContent('<!doctype html><body style="margin:0"><div id="root"></div></body>');
      await pauseMenuTouchClock(page);
      for (const script of scripts) await page.addScriptTag({ content: script });
      assert.equal(await page.evaluate(() => window.antd.version), version);
      await page.evaluate(mountFixture, profile);
      cases[profile.id] = await observeMenuTouch(page, profile);
      assert.deepEqual(messages, [], profile.id);
    }
    catch (error) {
      throw new Error(`Could not capture ${profile.id}`, { cause: error });
    }
    finally {
      await page.close();
    }
  }
  return cases;
}

const [output] = process.argv.slice(2);
assert.ok(output, 'Pass a reference output path');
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
