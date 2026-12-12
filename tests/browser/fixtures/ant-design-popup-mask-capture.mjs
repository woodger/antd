// Captures masks from the official Ant Design React browser build and its delegated triggers.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  getMaskCase, observePopupMask, popupMaskCss, popupMaskProfiles
} from '../popup/popup-mask-driver.ts';

const { version, revision, archives, dayjs, locale, timeZone } = antDesignReactReference;
const viewport = { width: 960, height: 690 };

/** Mounts the current owner around its real popup primitive, including the shared holder. */
function mountFixture(sample) {
  const { createElement: h, useState } = React;
  const { ConfigProvider, Dropdown, Popconfirm, Popover, Tooltip, Tabs } = antd;
  const zIndex = 2710;
  const items = Array.from({ length: 8 }, (_, index) => ({
    key: String(index), label: 'Overflow tab ' + index
  }));

  /** Resolves the custom portal by its public getter. */
  function getPopupContainer() {
    return document.getElementById('probe-mask-portal');
  }

  /** Retains the event log while a mask changes visibility. */
  function Fixture() {
    const [open, setOpen] = useState(false);
    const [mask, setMask] = useState(true);
    const [maskClosable, setClosable] = useState(false);
    const [events, setEvents] = useState([]);

    /** Adds an observation without affecting the current callback closure. */
    function record(entry) {
      setEvents(previous => [...previous, entry]);
    }

    /** Accepts a public visibility request. */
    function notify(next) {
      record(['request', next]);
      setOpen(next);
    }

    /** A real click inside the panel exercises the mask's stacking order. */
    function content() {
      return h('button', { type: 'button', onClick: () => record(['inside']) }, 'Inside mask probe');
    }

    const maskMotion = sample.animated ? {
      motionName: 'probe-mask-motion',
      motionAppear: false,
      onAppearStart() {
        record(['appear']);
        return { color: 'red' };
      },
      onEnterStart() { record(['enter']); },
      onLeaveStart() { record(['leave']); },
      onVisibleChanged(next) { record(['mask-complete', next]); }
    } : undefined;
    const forceRender = !sample.shared && !sample.animated && !sample.destroy;
    const options = {
      mask, maskClosable, maskMotion, open, forceRender, zIndex, trigger: ['click'],
      destroyOnHidden: sample.destroy,
      rootClassName: 'probe-mask-popup', onOpenChange: notify,
      getPopupContainer: sample.shared ? undefined : getPopupContainer
    };

    /** Uses each public component's normal path to the delegated popup. */
    function renderOwner() {
      if (sample.family === 'tabs') {
        return h(Tabs, {
          items, style: { width: 185 }, classNames: { popup: { root: 'probe-mask-popup' } }, more: {
          mask, maskClosable, maskMotion, visible: open, forceRender, zIndex,
          trigger: ['click'], getPopupContainer, popupRender: content, transitionName: '',
          onVisibleChange: notify
        } });
      }
      if (sample.family === 'dropdown') {
        return h(Dropdown, { ...options, popupRender: content, transitionName: '',
          styles: { root: { zIndex } } }, h('button', { type: 'button' }, 'Dropdown'));
      }
      if (sample.family === 'popover') {
        return h(Popover, { ...options, content: content() }, h('button', { type: 'button' }, 'Popover'));
      }
      if (sample.family === 'popconfirm') {
        return h(Popconfirm, { ...options, unique: sample.shared, title: content() },
          h('button', { type: 'button' }, 'Popconfirm'));
      }
      return h(Tooltip, { ...options, unique: sample.shared, title: content() },
        h('button', { type: 'button' }, 'Tooltip'));
    }

    const owner = renderOwner();
    return h(ConfigProvider, { theme: { token: { motion: sample.animated } } },
      h('button', { id: 'probe-mask-open', onClick: () => setOpen(true) }, 'Open'),
      h('button', { id: 'probe-mask-close', onClick: () => setOpen(false) }, 'Close'),
      h('button', { id: 'probe-mask-lock', onClick: () => setClosable(false) }, 'Lock'),
      h('button', { id: 'probe-mask-unlock', onClick: () => setClosable(undefined) }, 'Unlock'),
      h('button', { id: 'probe-mask-disable', onClick: () => setMask(false) }, 'Disable mask'),
      h('div', { style: { margin: 160 } },
        sample.shared ? h(Tooltip.UniqueProvider, null, owner) : owner),
      h('div', { id: 'probe-mask-portal' }),
      h('output', { id: 'probe-mask-events', hidden: true }, JSON.stringify(events))
    );
  }

  const root = ReactDOM.createRoot(document.getElementById('root'));
  ReactDOM.flushSync(() => root.render(h(Fixture)));
}

/** Starts a fresh page for each case to keep class names and events independent. */
async function capture(browser, scripts, profiles) {
  const cases = {};
  for (const profile of profiles) {
    const page = await browser.newPage({
      viewport, locale, timezoneId: timeZone, reducedMotion: 'no-preference'
    });
    page.setDefaultTimeout(7500);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['error', 'warning'].includes(message.type())) errors.push(message.text());
    });

    try {
      await page.setContent('<main id="root"></main>');
      for (const content of scripts) await page.addScriptTag({ content });
      assert.equal(await page.evaluate(() => antd.version), version);
      await page.addStyleTag({ content: popupMaskCss });
      await page.addScriptTag({ content: `(${mountFixture})(${JSON.stringify(getMaskCase(profile))});` });
      cases[profile] = await observePopupMask(page, profile);
      assert.deepEqual(errors, [], profile);
    }
    catch (error) {
      throw new Error(`Could not capture ${profile}`, { cause: error });
    }
    finally {
      await page.close();
    }
  }
  return cases;
}

const [output, ...selected] = process.argv.slice(2);
assert.ok(output, 'Pass the reference output path');
const profiles = selected.length ? selected : popupMaskProfiles;
assert.ok(profiles.every(profile => popupMaskProfiles.includes(profile)));
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const cases = await capture(browser, scripts, profiles);
  assert.deepEqual(await capture(browser, scripts, profiles), cases);
  const reference = { version, revision, archives, dayjs, viewport, locale, timeZone,
    browser: browser.version(), repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
