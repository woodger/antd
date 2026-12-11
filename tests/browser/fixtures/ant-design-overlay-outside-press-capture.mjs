// Captures real outside gestures and callback delivery against the pinned React runtime.
import assert from 'node:assert/strict';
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
  const { ConfigProvider, Popconfirm, Popover, Slider, Tooltip, Typography } = antd;

  /** Keeps the request journal alive after the owner accepts a close. */
  function Fixture() {
    const [open, setOpen] = useState(true);
    const [requests, setRequests] = useState([]);
    const config = profile.provider ? { trigger: profile.provider } : undefined;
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

    /** Renders the family under test with the public props used by the Svelte fixture. */
    function overlay() {
      switch (profile.family) {
        case 'tooltip': return h(Tooltip, { ...options, title: body }, trigger);
        case 'popover': return h(Popover, { ...options, title: 'Overlay', content: body }, trigger);
        case 'popconfirm':
          return h(Popconfirm, { ...options, title: 'Overlay', description: body }, trigger);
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
    profile.peer && h('div', { style: { margin: '80px 120px' } },
      h(Tooltip, { defaultOpen: true, trigger: [], unique: false,
        title: h('button', { type: 'button', id: 'outside-press-peer' }, 'Peer panel')
      }, h('span', null, 'Peer trigger'))),
    h('button', {
      type: 'button', id: 'outside-press-control', onMouseDown: event => event.preventDefault()
    }, 'Outside'), h('output', { id: 'outside-press-requests' }, JSON.stringify(requests))));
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
