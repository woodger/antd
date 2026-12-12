// Captures effective Dropdown alignment options through the official Ant Design UMD bundle.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import {
  dropdownAnchorProfiles, getDropdownAnchorOptions, observeDropdownAnchor
} from '../dropdown/dropdown-anchor-options-driver.ts';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';

const { version, locale, timeZone } = antDesignReactReference;
const viewport = { width: 960, height: 580 };

/** Mounts a passive popup whose intrinsic size differs from the trigger width. */
function mountFixture(profile) {
  const { createElement: h, useState } = React;
  const { ConfigProvider, Dropdown } = antd;
  const options = getOptions(profile);

  /** Changes trigger width and tracks the public callbacks without owning Dropdown visibility. */
  function Fixture() {
    const [width, setWidth] = useState(240);
    const [events, setEvents] = useState([]);
    const top = profile === 'flipped-element' ? 12 : 100;

    /** Records the element and merged alignment in the order supplied to the callback. */
    function onPopupAlign(popup, align) {
      const output = document.getElementById('dropdown-anchor-align');
      output.textContent = JSON.stringify({
        panel: popup.classList.contains('dropdown-anchor-probe'), points: align.points,
        offset: align.offset
      });
    }

    return h(ConfigProvider, { theme: { token: { motion: false } } },
      h('button', { id: 'dropdown-anchor-grow', onClick: () => setWidth(300),
        style: { position: 'absolute', left: 12, top: 350 } }, 'Grow trigger'),
      h('button', { id: 'dropdown-anchor-away', style: { position: 'absolute', left: 12, top: 420 } },
        'Away'),
      h(Dropdown, {
        ...options,
        onPopupAlign,
        onOpenChange: (open, info) => setEvents(previous => [...previous, [open, info.source]]),
        popupRender: () => h('div', { style: { width: 62, height: 30, background: 'white' } },
          'Panel')
      }, h('button', {
        id: 'dropdown-anchor-button',
        style: { position: 'absolute', left: 90, top, width, height: 38, border: 0 }
      }, 'Open')),
      h('output', { id: 'dropdown-anchor-align', hidden: true }),
      h('output', { id: 'dropdown-anchor-events', hidden: true }, JSON.stringify(events)));
  }

  const root = ReactDOM.createRoot(document.getElementById('root'));
  ReactDOM.flushSync(() => root.render(h(Fixture)));
}

/** Replays each profile in a new document to isolate popup state and viewport callbacks. */
async function capture(browser, scripts) {
  const cases = {};
  for (const profile of dropdownAnchorProfiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId: timeZone, reducedMotion: 'reduce' });
    page.setDefaultTimeout(6000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) errors.push(message.text());
    });

    try {
      await page.setContent('<main id="root"></main>');
      for (const content of scripts) await page.addScriptTag({ content });
      assert.equal(await page.evaluate(() => antd.version), version);
      await page.addScriptTag({ content: `const getOptions = ${getDropdownAnchorOptions};
        (${mountFixture})(${JSON.stringify(profile)});` });
      cases[profile] = await observeDropdownAnchor(page, profile);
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
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const scripts = loadAntDesignReactScripts();
  const cases = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), cases);

  const reference = { ...antDesignReactReference, viewport, browser: browser.version(), repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
