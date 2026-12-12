// Captures the selection left by releasing the controlled key in the published Tabs.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  readTabsRelease, releaseTabLabels, releaseTabOrder, runTabsReleaseAction,
  tabsReleaseControls, tabsReleaseProfiles
} from '../tabs/tabs-key-release-driver.ts';

const { version, locale, timeZone } = antDesignReactReference;
const viewport = { width: 1000, height: 740 };

/** Mounts a real Tabs owner with the same labels and updates as the Svelte fixture. */
async function mount(page, scripts, profile) {
  await page.setContent('<main id="mount" style="width: 600px"></main>');
  for (const content of scripts) {
    await page.addScriptTag({ content });
  }

  const actual = await page.evaluate(({ labels, initialOrder, controls, profile }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useState } = React;
    const { Tabs, ConfigProvider } = antd;

    /** Changes the controlled key and the current item list in the same owner. */
    function Fixture() {
      const [activeKey, setActiveKey] = useState(profile.ownerKey);
      const [order, setOrder] = useState(initialOrder);
      const [events, setEvents] = useState([]);
      const items = order.map(key => ({
        key, label: labels[key], children: `Panel ${labels[key]}`
      }));

      /** Releases the key and updates the item list in one React commit when requested. */
      function applyControl(control) {
        if (control.ownerKey !== undefined) {
          setActiveKey(control.ownerKey ?? undefined);
        }
        if (control.order) {
          setOrder(control.order);
        }
      }

      return h(ConfigProvider, { theme: { token: { motion: false } } },
        h(Tabs, {
          id: 'release-tabs',
          items,
          defaultActiveKey: profile.defaultKey,
          activeKey,
          animated: false,
          onChange: key => setEvents(previous => [...previous, key])
        }),
        ...controls.map(control => h('button', {
          type: 'button', key: control.id, onClick: () => applyControl(control)
        }, control.label)),
        h('output', { id: 'tabs-release-owner' }, JSON.stringify(activeKey ?? null)),
        h('output', { id: 'tabs-release-events' }, JSON.stringify(events)));
    }

    const root = ReactDOM.createRoot(document.getElementById('mount'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, {
    labels: releaseTabLabels,
    initialOrder: releaseTabOrder,
    controls: tabsReleaseControls,
    profile
  });
  assert.equal(actual, version);
}

/** Runs one scenario per page and checks for errors or warnings in the source runtime. */
async function capture(browser, scripts) {
  const profiles = {};
  for (const profile of tabsReleaseProfiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId: timeZone });
    page.setDefaultTimeout(8_000);
    const messages = [];
    page.on('pageerror', error => messages.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) {
        messages.push(message.text());
      }
    });

    try {
      await mount(page, scripts, profile);
      const initial = await readTabsRelease(page);
      const frames = [];
      for (const action of profile.actions) {
        await runTabsReleaseAction(page, action);
        const frame = await readTabsRelease(page);
        frames.push({ action, ...frame });
      }
      profiles[profile.id] = { initial, frames };
      assert.deepEqual(messages, [], profile.id);
    }
    finally {
      await page.close();
    }
  }
  return profiles;
}

const output = process.argv[2];
assert.ok(output, 'Pass an output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });

try {
  const profiles = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), profiles);
  const reference = {
    ...antDesignReactReference, rcTabs: '1.13.0', viewport, browser: browser.version(), repeat: 2
  };
  writeFileSync(output, JSON.stringify({ reference, profiles }, null, 2) + '\n');
}
finally {
  await browser.close();
}
