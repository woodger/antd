// Records the popup boundary from the published overlay components and Select.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import { overlayOwnedPopupCases, overlayOwnedPopupShadowHostId } from './overlay-owned-popup-cases.ts';
import { observeOverlayOwnedPopup } from '../popup/overlay-owned-popup-driver.ts';

/** Mounts the same controls and separately portaled Select as the library fixture. */
async function mount(page, scripts, profile) {
  await page.setContent('<!doctype html><div id="app"></div>');
  for (const content of scripts) {
    await page.addScriptTag({ content });
  }

  const version = await page.evaluate(({ profile, hostId }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: element, useState } = React;
    const options = [{ value: 'a', label: 'Alpha' }, { value: 'b', label: 'Beta' }];
    const components = { tooltip: antd.Tooltip, popover: antd.Popover, popconfirm: antd.Popconfirm };
    const opensChild = Boolean(profile.shared && profile.action === 'click');

    /** Shares a portal root with the overlay without putting the Select list inside the panel. */
    function getPopupContainer(trigger) {
      const document = trigger.ownerDocument;
      const shadow = document.getElementById(hostId)?.shadowRoot;
      return shadow?.querySelector('[data-owned-overlay-portal]') ?? document.body;
    }

    /** Holds the child list open after the editor requests it, even in cached shared content. */
    function Choice({ value, onChange }) {
      const [open, setOpen] = useState(!opensChild);

      /** Keeps the selection frame visible for the parent boundary comparison. */
      function keepChildOpen(next) {
        if (next) setOpen(true);
      }

      return element(antd.Select, {
        'aria-label': 'Portaled choice', open, virtual: false, value, options,
        style: { width: 150 }, onChange, getPopupContainer,
        onOpenChange: opensChild ? keepChildOpen : undefined
      });
    }

    /** Opens through the owner or trigger and records whether the overlay accepted a pointer. */
    function Fixture() {
      const [open, setOpen] = useState(false);
      const [value, setValue] = useState('a');
      const [requests, setRequests] = useState([]);

      /** Records every visibility request before applying the owner's decision. */
      function onOpenChange(next) {
        setRequests(previous => [...previous, next]);
        if (next || !profile.rejectClose) setOpen(next);
      }

      const content = element('div', { style: { width: 190 } },
        element('button', { type: 'button', id: 'owned-overlay-inset' }, 'Overlay inset'),
        element('div', null, element(Choice, { value, onChange: setValue })));
      const bodies = {
        tooltip: { title: content }, popover: { content },
        popconfirm: { title: 'Confirm', description: content }
      };
      const overlay = {
        open, trigger: [profile.action], placement: 'bottom', destroyOnHidden: true,
        mouseEnterDelay: 0, mouseLeaveDelay: profile.leaveDelay,
        classNames: { root: 'owned-overlay-panel' }, getPopupContainer, onOpenChange,
        ...bodies[profile.kind]
      };
      return element(antd.ConfigProvider, {
        theme: { token: { motion: false } }, tooltip: profile.shared ? { unique: true } : undefined
      },
        element('button', { type: 'button', id: 'owned-overlay-open', onClick: () => setOpen(true) },
          'Open by owner'),
        element('button', { type: 'button', id: 'owned-overlay-outside' }, 'Outside overlay'),
        element('div', { style: { marginBlock: 160 } }, element(components[profile.kind], overlay,
          element('button', { type: 'button', id: 'owned-overlay-trigger' }, 'Open overlay'))),
        element('output', { id: 'owned-overlay-value' }, value),
        element('output', { id: 'owned-overlay-requests' }, JSON.stringify(requests)));
    }

    const root = ReactDOM.createRoot(document.getElementById('app'));
    ReactDOM.flushSync(() => root.render(element(Fixture)));
    return antd.version;
  }, { profile, hostId: overlayOwnedPopupShadowHostId });

  assert.equal(version, antDesignReactReference.version);
}

/** Uses a clean page for each trace and checks for errors and warnings. */
async function capture(browser, scripts) {
  const { locale, timeZone: timezoneId } = antDesignReactReference;
  const cases = {};
  for (const profile of overlayOwnedPopupCases) {
    const page = await browser.newPage({ viewport: { width: 1200, height: 1000 }, locale, timezoneId });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) errors.push(message.text());
    });

    try {
      await mount(page, scripts, profile);
      const usesSharedSurface = profile.shared && profile.kind === 'tooltip';
      cases[profile.id] = await observeOverlayOwnedPopup(page, profile, usesSharedSurface);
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
