// Captures the official Listy item and group renderers on fixed data and virtual windows.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  listyRendererGroupText, listyRendererHeight, listyRendererItemText, listyRendererOptions,
  listyRendererProfiles, listyRendererRows, listyRendererStyles, observeListyRenderers
} from '../listy/listy-renderers-driver.ts';

const { version, locale, timeZone } = antDesignReactReference;
const viewport = { width: 1024, height: 680 };

/** Mounts the official list with the shared data and author-defined content functions. */
async function mount(page, scripts, profile) {
  await page.setContent('<main id="mount"></main>');
  for (const content of scripts) await page.addScriptTag({ content });
  await page.addScriptTag({
    content: [
      listyRendererGroupText, listyRendererItemText, listyRendererRows
    ].map(callback => callback.toString()).join('\n')
  });
  const actual = await page.evaluate(({ options, height, styles }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useRef, useState } = React;
    const { ConfigProvider, Listy } = antd;
    const { virtual, grouped, sticky } = options;

    /** Replaces the input data while keeping the item's own editor and key. */
    function Fixture() {
      const [updated, setUpdated] = useState(false);
      const data = listyRendererRows(updated);
      const list = useRef();

      /** Returns mixed scalar and element content from the author. */
      function itemRender(item, index) {
        const label = listyRendererItemText(item, index, data[index] === item);
        const editor = item.id === 0 ? h('input', {
          key: 'draft', 'aria-label': 'Row draft', defaultValue: 'Initial row draft'
        }) : null;
        return [label, [item.id === 0 ? 0 : false, null, editor]];
      }

      /** Receives all group members for both the regular and the sticky heading. */
      function title(key, members) {
        const label = listyRendererGroupText(key, members, members.every(item => data.includes(item)));
        return [label, key === '' ? 0 : false];
      }

      /** Scrolls through the real Listy ref to content outside the virtual window. */
      function scroll() {
        list.current.scrollTo(grouped ? { groupKey: 'last', align: 'top', offset: -18 }
          : { key: 16, align: 'top' });
      }

      return h(ConfigProvider, { theme: { token: { motion: false } } },
        h('button', { type: 'button', onClick: () => setUpdated(value => !value) },
          'Update rendered list'),
        h('button', { type: 'button', onClick: scroll }, 'Scroll rendered list'),
        h(Listy, {
          items: data, rowKey: 'id', rootClassName: 'listy-render-audit',
          ref: list, virtual, sticky, height, styles, itemRender,
          group: grouped ? { key: item => item.team, title } : undefined
        }));
    }

    const root = ReactDOM.createRoot(document.getElementById('mount'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, { options: listyRendererOptions(profile), height: listyRendererHeight, styles: listyRendererStyles });
  assert.equal(actual, version);
}

/** Repeats the scenario in a fresh page and verifies clean browser diagnostics. */
async function capture(browser, scripts) {
  const profiles = {};
  for (const profile of listyRendererProfiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId: timeZone, reducedMotion: 'reduce' });
    page.setDefaultTimeout(7000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) errors.push(message.text());
    });

    try {
      await mount(page, scripts, profile);
      profiles[profile] = await observeListyRenderers(page, profile);
      assert.deepEqual(errors, []);
    }
    catch (error) {
      throw new Error(profile, { cause: error });
    }
    finally {
      await page.close();
    }
  }
  return profiles;
}

const output = process.argv[2];
assert.ok(output, 'Pass the reference output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const profiles = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), profiles);
  const reference = { ...antDesignReactReference, viewport, browser: browser.version(), repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, profiles }, null, 2) + '\n');
}
finally {
  await browser.close();
}
