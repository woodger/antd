// Records the current Dropdown runtime actions from the independently verified Ant Design UMD.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import {
  dropdownActionNames, getDropdownActionOptions, observeDropdownActions
} from '../dropdown/dropdown-trigger-actions-driver.ts';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';

const { version, locale, timeZone } = antDesignReactReference;
const viewport = { width: 900, height: 570 };

/** Mounts Dropdown with a passive probe popup containing one focusable input. */
function mountFixture(profile) {
  const { createElement: h, useState } = React;
  const { ConfigProvider, Dropdown } = antd;

  /** Changes the action configuration or removes the owner while leaving its log mounted. */
  function Fixture() {
    const [updated, setUpdated] = useState(false);
    const [mounted, setMounted] = useState(true);
    const [events, setEvents] = useState([]);
    const options = getOptions(profile, updated);

    /** Identifies the listener current when the trigger delivers its request. */
    function onOpenChange(open, info) {
      const listener = updated ? 'updated' : 'initial';
      setEvents(previous => [...previous, [listener, open, info.source]]);
    }

    return h(ConfigProvider, { theme: { token: { motion: false } } },
      h('button', { id: 'dropdown-action-update', onClick: () => setUpdated(true) }, 'Update'),
      h('button', { id: 'dropdown-action-remove', onClick: () => setMounted(false) }, 'Remove'),
      h('button', { id: 'dropdown-action-outside' }, 'Outside'),
      mounted && h('div', { style: { margin: 100 } }, h(Dropdown, {
        ...options,
        onOpenChange,
        popupRender: () => h('div', { style: { background: 'white', padding: 12 } },
          h('input', { id: 'dropdown-action-input', 'aria-label': 'Popup draft' }))
      }, h('button', { id: 'dropdown-action-trigger' }, 'Actions'))),
      h('output', { id: 'dropdown-action-events', hidden: true }, JSON.stringify(events)));
  }

  const root = ReactDOM.createRoot(document.getElementById('root'));
  ReactDOM.flushSync(() => root.render(h(Fixture)));
}

/** Separates gesture state and resources between the source profiles. */
async function capture(browser, scripts, profiles) {
  const cases = {};
  for (const profile of profiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId: timeZone,
      reducedMotion: 'reduce', hasTouch: profile.startsWith('touch-') });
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
      await page.addScriptTag({ content: `const getOptions = ${getDropdownActionOptions};
        (${mountFixture})(${JSON.stringify(profile)});` });
      cases[profile] = await observeDropdownActions(page, profile);
      assert.deepEqual(errors, [], profile);
    }
    finally {
      await page.close();
    }
  }
  return cases;
}

const [output, ...selected] = process.argv.slice(2);
assert.ok(output, 'Pass the reference output path');
const profiles = selected.length ? selected : dropdownActionNames;
assert.ok(profiles.every(profile => dropdownActionNames.includes(profile)));
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const cases = await capture(browser, scripts, profiles);
  assert.deepEqual(await capture(browser, scripts, profiles), cases);

  const reference = { ...antDesignReactReference, viewport, browser: browser.version(), repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
