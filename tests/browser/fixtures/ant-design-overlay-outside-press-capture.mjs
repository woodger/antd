// Captures real outside gestures and callback delivery against the pinned React runtime.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  observeOutsidePress, outsidePressProfiles, pauseOutsidePressClock
} from '../popup/overlay-outside-press-driver.ts';

const { version, locale, timeZone } = antDesignReactReference;
const viewport = { width: 940, height: 630 };

/** Mounts the public overlays with the same triggers, focus handling and visibility owner. */
function mountFixture(profile) {
  const { React, ReactDOM, antd } = window;
  const { createElement: h, useState } = React;
  const { ConfigProvider, Dropdown, Popconfirm, Popover, Slider, Tabs, Tooltip, Typography } = antd;
  const tabs = Array.from({ length: 8 }, (_, index) => ({
    key: String(index), label: `Section ${index}`
  }));

  /** Keeps the request journal alive after the owner accepts a close. */
  function Fixture() {
    const [open, setOpen] = useState(true);
    const [requests, setRequests] = useState([]);
    const config = profile.provider ? { trigger: profile.provider } : undefined;
    const menuFamily = profile.family === 'dropdown' || profile.family === 'tabs-more';
    const options = {
      open, trigger: profile.trigger, hideAction: profile.hideAction,
      unique: Boolean(profile.shared), rootClassName: 'outside-press-surface',
      mask: profile.lockedMask, maskClosable: !profile.lockedMask, onOpenChange: request
    };

    /** Logs a request even if the owner retains its open value. */
    function request(next) {
      setRequests(previous => [...previous, next]);
      if (profile.accept) setOpen(next);
    }

    const body = h('button', {
      type: 'button', id: 'outside-press-inside', onMouseDown: event => event.preventDefault()
    }, 'Inside');
    const trigger = h('button', { type: 'button', id: 'outside-press-trigger' }, 'Trigger');
    const peer = h(Tooltip, {
      defaultOpen: true, open: menuFamily ? true : undefined, trigger: [], unique: false,
      getPopupContainer: profile.ownedPeer ? node => node.ownerDocument.body : undefined,
      title: h('button', { type: 'button', id: 'outside-press-peer' }, 'Peer panel')
    }, h('span', null, 'Peer trigger'));
    const menuOptions = {
      trigger: profile.trigger, hideAction: profile.hideAction, mask: profile.lockedMask,
      maskClosable: !profile.lockedMask,
      popupRender: () => profile.ownedPeer ? h('div', null, body, peer) : body
    };

    /** Renders the family under test with the public props used by the Svelte fixture. */
    function overlay() {
      switch (profile.family) {
        case 'tooltip': return h(Tooltip, { ...options, title: body }, trigger);
        case 'popover': return h(Popover, { ...options, title: 'Overlay', content: body }, trigger);
        case 'popconfirm':
          return h(Popconfirm, { ...options, title: 'Overlay', description: body }, trigger);
        case 'dropdown':
          return h(Dropdown, {
            ...menuOptions, open, onOpenChange: request, rootClassName: 'outside-press-surface'
          }, trigger);
        case 'tabs-more':
          return h(Tabs, {
            id: 'outside-press-tabs', items: tabs, style: { width: 300 }, more: {
              ...menuOptions, visible: open, onVisibleChange: request,
              overlayClassName: 'outside-press-surface', transitionName: ''
            }
          });
        case 'typography':
          return h(Typography.Text, {
            id: 'outside-press-trigger', tabIndex: 0, style: { display: 'inline-block', width: 90 },
            ellipsis: { tooltip: { ...options, title: body } }
          }, 'The quick brown fox jumped over a lazy dog that was ready for bed');
      }
    }

    return h(ConfigProvider, {
      theme: { token: { motion: false } },
      tooltip: profile.family === 'tooltip' || profile.family === 'typography' ? config : undefined,
      popover: profile.family === 'popover' ? config : undefined,
      popconfirm: profile.family === 'popconfirm' ? config : undefined
    }, h(Tooltip.UniqueProvider, null,
    h('div', { style: { margin: '130px 120px' } }, overlay()),
    profile.range && h('div', {
      id: 'outside-press-range', style: { width: 240, margin: '40px 120px' }
    },
      h(Slider, { range: true, defaultValue: [30, 65], ariaLabelForHandle: ['First', 'Last'],
        tooltip: { open: false, formatter: null } })),
    profile.peer && h('div', { style: { margin: '80px 120px' } }, peer),
    h('button', {
      type: 'button', id: 'outside-press-control', onMouseDown: event => event.preventDefault()
    }, 'Outside'),
    menuFamily && h('button', { type: 'button', id: 'outside-press-focusable' }, 'Focusable outside'),
    h('output', { id: 'outside-press-requests' }, JSON.stringify(requests))));
  }

  const root = ReactDOM.createRoot(document.getElementById('root'));
  ReactDOM.flushSync(() => root.render(h(Fixture)));
}

/** Isolates each profile from previous touch, hover, focus and native motion state. */
async function capture(browser, scripts) {
  const cases = {};
  for (const profile of outsidePressProfiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId: timeZone, hasTouch: true });
    page.setDefaultTimeout(7500);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (message.type() === 'error' || message.type() === 'warning') errors.push(message.text());
    });
    try {
      await page.setContent('<!doctype html><div id="root"></div>');
      await pauseOutsidePressClock(page);
      for (const script of scripts) await page.addScriptTag({ content: script });
      assert.equal(await page.evaluate(() => window.antd.version), version);
      await page.evaluate(mountFixture, profile);
      cases[profile.id] = await observeOutsidePress(page, profile);
      assert.deepEqual(errors, [], profile.id);
    }
    catch (error) {
      throw new Error('Could not capture outside presses for ' + profile.id, { cause: error });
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
