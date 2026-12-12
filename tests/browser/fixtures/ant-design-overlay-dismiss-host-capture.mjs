// Records the result of dismissal callbacks from the pinned, unmodified Ant Design bundle.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  dismissOverlay, disposeDismissal, overlayDismissProfiles, prepareDismissal,
  readDismissal, resolveDismissal, settleDismissal, switchPassiveHost
} from '../popup/overlay-dismiss-host-driver.ts';

const viewport = { width: 1000, height: 680 };

/** Installs the original overlay under a controlled owner with stable props and host lookup. */
async function mount(page, scripts, profile) {
  await page.setContent('<!doctype html><main></main>');
  for (const content of scripts) await page.addScriptTag({ content });

  const version = await page.evaluate(profile => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useState } = React;
    const { family, host, action, owner, provider, accept } = profile;
    const theme = { token: { motion: false } };
    const events = [];
    let resolveConfirmation;
    let setMoved;
    let setOpen;
    let setMounted;

    /** Measures the host returned for the original trigger. */
    function lookup(anchor) {
      if (anchor?.id !== 'overlay-dismiss-trigger') throw new Error('Unexpected overlay trigger');
      return anchor.ownerDocument.querySelector('[data-overlay-dismiss-target]') ?? document.body;
    }

    /** Logs the callbacks without itself rerendering the owner. */
    function record(event) {
      events.push(event);
      document.getElementById('overlay-dismiss-events').textContent = JSON.stringify(events);
    }

    /** Mounts the requested host in the same update as the chosen handler. */
    function updateHost() {
      if (host === 'mount' || host === 'replace') setMoved(true);
    }

    /** Declines or accepts dismissal under the same controlled open prop. */
    function notifyVisibility(next) {
      record(['open', next]);
      if (next) return;

      if (!owner || owner === 'binding') updateHost();
      if (accept === 'close') setOpen(false);
      if (accept === 'unmount') setMounted(false);
    }

    /** Changes hosts at the beginning of the action when the profile uses onConfirm. */
    function confirm() {
      record(['confirm']);
      if (owner === 'confirm') updateHost();
      if (action === 'deferred') {
        const pending = new Promise(resolve => { resolveConfirmation = resolve; });
        return pending;
      }
    }

    const draft = h('input', { 'aria-label': 'Overlay draft', defaultValue: 'Initial overlay draft' });
    const options = {
      trigger: action === 'leave' ? 'hover' : 'click',
      mouseLeaveDelay: 0.05,
      classNames: { root: 'overlay-dismiss-panel' },
      getPopupContainer: provider ? undefined : lookup,
      onOpenChange: notifyVisibility
    };
    const payload = {
      Tooltip: { title: draft },
      Popover: { title: 'Owner container', content: draft },
      Popconfirm: {
        title: 'Owner container',
        description: draft,
        okText: 'Confirm',
        cancelText: 'Cancel',
        onConfirm: confirm,
        onCancel: () => {
          record(['cancel']);
          if (owner === 'cancel') updateHost();
        },
        cancelButtonProps: {
          onClick: () => {
            record(['cancel-click']);
            if (owner === 'cancel-button') updateHost();
          }
        }
      }
    };

    /** Keeps host markup and controlled open state in the same external owner. */
    function Fixture() {
      const [open, applyOpen] = useState(true);
      const [moved, applyMoved] = useState(false);
      const [mounted, applyMounted] = useState(true);
      setOpen = applyOpen;
      setMoved = applyMoved;
      setMounted = applyMounted;
      const trigger = h('button', { id: 'overlay-dismiss-trigger', type: 'button' }, 'Trigger');

      return h('section', { style: { position: 'fixed', top: 160, left: 120 } },
        h(antd.ConfigProvider, { theme, getPopupContainer: provider ? lookup : undefined },
          mounted && h(antd[family], { ...options, ...payload[family], open }, trigger),
          (!moved || host !== 'replace') && h('div', {
            id: 'overlay-dismiss-one', 'data-overlay-dismiss-host': '',
            'data-overlay-dismiss-target': moved ? undefined : ''
          }),
          (moved || host === 'passive') && h('div', {
            id: 'overlay-dismiss-two', 'data-overlay-dismiss-host': '',
            'data-overlay-dismiss-target': moved ? '' : undefined
          })),
        h('button', { id: 'overlay-dismiss-outside', type: 'button', style: { marginTop: 140 } }, 'Outside'),
        h('button', { id: 'overlay-dismiss-resolve', type: 'button', onClick: () => resolveConfirmation?.() },
          'Resolve confirmation'),
        h('output', { id: 'overlay-dismiss-events' }, '[]'));
    }

    const root = ReactDOM.createRoot(document.querySelector('main'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, profile);

  assert.equal(version, antDesignReactReference.version);
}

/** Records the visible stages while keeping the original DOM handles alive. */
async function readFrames(page, profile) {
  const elements = await prepareDismissal(page);
  try {
    const initial = await readDismissal(page, elements);
    if (profile.host === 'passive') {
      await switchPassiveHost(page);
      await settleDismissal(page);
      assert.deepEqual(await readDismissal(page, elements), initial);
    }

    await dismissOverlay(page, profile.action);
    await settleDismissal(page);
    const after = await readDismissal(page, elements);
    let resolved;
    if (profile.action === 'deferred') {
      await resolveDismissal(page);
      await settleDismissal(page);
      resolved = await readDismissal(page, elements);
    }

    return { id: profile.id, initial, after, resolved };
  }
  finally {
    await disposeDismissal(elements);
  }
}

/** Fails a source capture if the rendered overlay reports a browser diagnostic. */
async function capture(browser, scripts, profile) {
  const { locale, timeZone: timezoneId } = antDesignReactReference;
  const page = await browser.newPage({ viewport, locale, timezoneId, reducedMotion: 'reduce' });
  const diagnostics = [];
  page.on('pageerror', error => diagnostics.push(error.message));
  page.on('console', message => {
    if (['error', 'warning'].includes(message.type())) diagnostics.push(message.text());
  });

  try {
    await mount(page, scripts, profile);
    const frames = await readFrames(page, profile);
    assert.deepEqual(diagnostics, []);
    return frames;
  }
  catch (error) {
    throw new Error(`Overlay dismissal capture failed for ${profile.id}`, { cause: error });
  }
  finally {
    await page.close();
  }
}

const output = process.argv[2];
assert.ok(output, 'Pass the reference output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const cases = [];
  for (const profile of overlayDismissProfiles) {
    const result = await capture(browser, scripts, profile);
    assert.deepEqual(await capture(browser, scripts, profile), result, profile.id);
    cases.push(result);
  }
  const reference = { ...antDesignReactReference, browser: browser.version(), viewport, repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
