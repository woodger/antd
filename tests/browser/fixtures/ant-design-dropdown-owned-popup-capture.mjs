// Records the independently published Dropdown and Select through their public browser APIs.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import { dropdownOwnedPopupCases, dropdownShadowHostId } from './dropdown-owned-popup-cases.ts';
import { observeDropdownOwnedPopup } from '../dropdown/dropdown-owned-popup-driver.ts';

/** Mounts the same owner controls and separately portaled Select as the Svelte fixture. */
async function mount(page, scripts, profile) {
  await page.setContent('<!doctype html><div id="app"></div>');
  for (const content of scripts) {
    await page.addScriptTag({ content });
  }

  const version = await page.evaluate(({ profile, hostId }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: element, useState } = React;
    const options = [{ value: 'a', label: 'Alpha' }, { value: 'b', label: 'Beta' }];

    /** Looks up the supplied shadow container when the popup first needs it. */
    function getPortal(trigger) {
      const document = trigger.ownerDocument;
      const shadow = document.getElementById(hostId)?.shadowRoot;
      return shadow?.querySelector('[data-dropdown-portal]') ?? document.body;
    }

    /** Holds the visible state and selection while recording public close requests. */
    function Fixture() {
      const [open, setOpen] = useState(false);
      const [value, setValue] = useState('a');
      const [requests, setRequests] = useState([]);

      /** Accepts visibility according to the active owner profile. */
      function handleOpenChange(next, { source }) {
        setRequests(previous => [...previous, [next, source]]);
        if (next || !profile.rejectClose) setOpen(next);
      }

      /** Keeps the list open in a different DOM subtree while Dropdown is visible. */
      function popupRender() {
        return element('div', { style: { width: 190 } },
          element('button', { type: 'button', id: 'owned-inset' }, 'Dropdown inset'),
          element('div', null, element(antd.Select, {
            'aria-label': 'Portaled choice', open: true, virtual: false, value,
            style: { width: 150 }, options, onChange: setValue,
            getPopupContainer: getPortal
          })));
      }

      const dropdown = {
        open, trigger: [profile.action], popupRender, destroyOnHidden: true,
        getPopupContainer: profile.sharedShadow ? getPortal : undefined,
        mouseEnterDelay: profile.enterDelay ?? 0, mouseLeaveDelay: profile.leaveDelay,
        onOpenChange: handleOpenChange, classNames: { root: 'owned-dropdown' }
      };
      return element(antd.ConfigProvider, { theme: { token: { motion: false } } },
        element('button', { type: 'button', id: 'owned-open', onClick: () => setOpen(true) },
          'Open by owner'),
        element('button', { type: 'button', id: 'owned-outside' }, 'Outside Dropdown'),
        element('div', { style: { marginTop: 160 } }, element(antd.Dropdown, dropdown,
          element('button', { type: 'button', id: 'owned-trigger' }, 'Open Dropdown'))),
        element('output', { id: 'owned-value' }, value),
        element('output', { id: 'owned-requests' }, JSON.stringify(requests)));
    }

    const root = ReactDOM.createRoot(document.getElementById('app'));
    ReactDOM.flushSync(() => root.render(element(Fixture)));
    return antd.version;
  }, { profile, hostId: dropdownShadowHostId });

  assert.equal(version, antDesignReactReference.version);
}

/** Recreates the page for each profile and checks browser diagnostics. */
async function capture(browser, scripts) {
  const { locale, timeZone: timezoneId } = antDesignReactReference;
  const cases = {};
  for (const profile of dropdownOwnedPopupCases) {
    const page = await browser.newPage({ viewport: { width: 1200, height: 1000 }, locale, timezoneId });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) errors.push(message.text());
    });

    try {
      await mount(page, scripts, profile);
      cases[profile.id] = await observeDropdownOwnedPopup(page, profile);
      assert.deepEqual(errors, [], profile.id);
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
