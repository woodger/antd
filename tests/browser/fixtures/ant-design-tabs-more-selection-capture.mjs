// Records live More options, focus, and activation in the integrity-checked React release.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  observeTabsMoreSelection, tabsMoreSelectionProfiles
} from '../tabs/tabs-more-selection-driver.ts';

const { version, revision, archives, dayjs, locale, timeZone } = antDesignReactReference;
const viewport = { width: 1100, height: 650 };

/** Supplies the same changes to the original React Tabs, including a fully replaced menu. */
function mountFixture({ custom }) {
  const { createElement: h, useState } = React;
  const { ConfigProvider, Tabs } = antd;
  const original = Array.from({ length: 8 }, (_, index) => ({
    key: `k${index}`, label: `Section ${index}`, children: `Body ${index}`
  }));

  /** Owns the updates and records React's native event subtype and callback order. */
  function Fixture() {
    const [items, setItems] = useState(original);
    const [width, setWidth] = useState(320);
    const [events, setEvents] = useState([]);

    /** Changes layout or the highlighted item while the More button retains focus. */
    function update(event) {
      const change = event.currentTarget.value;
      const key = 'k2';
      if (change === 'widen') setWidth(490);
      else if (change === 'fit') setWidth(950);
      else if (change === 'shrink') setWidth(320);
      else if (change === 'remove') setItems(previous => previous.filter(item => item.key !== key));
      else if (change === 'restore') setItems(original);
      else if (change === 'disable') setItems(previous => previous.map(item => item.key === key
        ? { ...item, disabled: true } : item));
      else if (change === 'rename') setItems(previous => previous.map(item => item.key === key
        ? { ...item, label: `Renamed ${key}` } : item));
      else if (change === 'reorder') {
        setItems(previous => [...previous.filter(item => item.key !== key),
          ...previous.filter(item => item.key === key)]);
      }
    }

    /** Displays restTabs when popupRender replaces the standard listbox and its option DOM. */
    function replaceMenu(_menu, { restTabs }) {
      return h('output', { id: 'more-selection-custom' }, restTabs.map(tab => tab.key).join(','));
    }

    /** Reads nativeEvent within React's onTabClick dispatch. */
    function tabClick(key, event) {
      const type = event.nativeEvent instanceof MouseEvent ? 'mouse' : 'keyboard';
      setEvents(previous => [...previous, ['click', key, type]]);
    }

    return h(ConfigProvider, { theme: { token: { motion: false } } },
      h('div', { id: 'more-selection-stage', style: { width, margin: '72px 48px' } }, h(Tabs, {
        id: 'more-selection-tabs', items, styles: { item: { width: '100px' } }, tabBarGutter: 8,
        animated: false, more: custom ? { popupRender: replaceMenu } : undefined,
        onTabClick: tabClick,
        onChange: key => setEvents(previous => [...previous, ['change', key]])
      })),
      h('button', { id: 'more-selection-update', type: 'button', onClick: update }, 'Update'),
      h('output', { id: 'more-selection-events' }, JSON.stringify(events))
    );
  }

  const root = ReactDOM.createRoot(document.getElementById('root'));
  ReactDOM.flushSync(() => root.render(h(Fixture)));
}

/** Captures each profile on a fresh page with its actual pointer capabilities. */
async function capture(browser, scripts) {
  const cases = {};
  for (const [name, profile] of Object.entries(tabsMoreSelectionProfiles)) {
    const hasTouch = profile.touch === true;
    const page = await browser.newPage({ viewport, locale, timezoneId: timeZone, hasTouch });
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', entry => {
      if (['warning', 'error'].includes(entry.type())) errors.push(entry.text());
    });

    try {
      await page.setContent('<!doctype html><main id="root"></main>');
      for (const content of scripts) await page.addScriptTag({ content });
      assert.equal(await page.evaluate(() => antd.version), version);
      await page.evaluate(mountFixture, profile);
      cases[name] = await observeTabsMoreSelection(page, name);
      assert.deepEqual(errors, [], name);
    }
    finally {
      await page.close();
    }
  }

  return cases;
}

const [path] = process.argv.slice(2);
assert.ok(path, 'Pass the comparison output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const cases = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), cases);
  const reference = {
    version, revision, archives, dayjs, viewport, locale, timeZone, browser: browser.version(), repeat: 2
  };
  writeFileSync(path, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
