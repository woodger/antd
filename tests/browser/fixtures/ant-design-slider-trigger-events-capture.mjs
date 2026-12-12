// Captures Slider Tooltip's native observer ownership in the pinned React build.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import { observeSliderTriggerEvents, sliderTriggerProfiles } from '../slider/slider-trigger-events-driver.ts';

const viewport = { width: 960, height: 680 };
const { version, locale, timeZone } = antDesignReactReference;

/** Mounts a real Slider and enables the delegated handlers through its public tooltip options. */
function mountFixture(profile) {
  const { createElement: h, useState } = React;
  const { ConfigProvider, Slider } = antd;
  const range = ['pinned-range', 'active-range', 'touch-range', 'unpin'].includes(profile);

  /** Retains the owner journal when a visibility request replaces or removes its listener. */
  function Owner() {
    const [pinned, setPinned] = useState(profile !== 'active-range');
    const [mounted, setMounted] = useState(true);
    const [replacement, setReplacement] = useState(false);
    const [events, setEvents] = useState([]);
    const handlers = {
      onMouseEnter: 'enter', onMouseLeave: 'leave', onMouseDown: 'down',
      onClick: 'click', onContextMenu: 'context', onTouchStart: 'touch',
      onFocus: 'focus', onBlur: 'blur'
    };

    /** Samples the authored handle during the real callback. */
    function observe(name, event) {
      const input = event.currentTarget;
      const native = event.nativeEvent;
      const Kind = name === 'touch' ? TouchEvent
        : name === 'focus' || name === 'blur' ? FocusEvent : MouseEvent;
      const record = {
        event: name,
        listener: replacement ? 'replacement' : 'initial',
        type: native.type,
        value: Number(input.getAttribute('aria-valuenow')),
        handle: input.matches('.ant-slider-handle[role="slider"]') && input === event.target,
        native: native instanceof Kind,
        prevented: event.defaultPrevented,
        connected: input.isConnected
      };
      setEvents(previous => [...previous, record]);
    }

    /** Changes the owner synchronously so a notification can prove when its listener was captured. */
    function request(open) {
      if (profile !== 'replace' && profile !== 'remove') return;

      setEvents(previous => [...previous, { event: 'request', open }]);
      ReactDOM.flushSync(() => {
        if (profile === 'replace') setReplacement(true);
        else setMounted(false);
      });
    }

    const tooltip = Object.fromEntries(Object.entries(handlers).map(([prop, name]) =>
      [prop, event => observe(name, event)]));
    Object.assign(tooltip, {
      open: range ? pinned || undefined : false,
      trigger: ['click', 'focus', 'contextMenu'],
      formatter: profile === 'empty' ? null : undefined,
      onOpenChange: request
    });

    return h(ConfigProvider, { theme: { token: { motion: false } } },
      h('button', { id: 'slider-events-outside', type: 'button' }, 'Outside'),
      h('button', { id: 'slider-events-unpin', type: 'button', onClick: () => setPinned(false) }, 'Unpin'),
      mounted && h(Slider, {
        range, tooltip, disabled: profile === 'disabled', defaultValue: range ? [30, 70] : 35,
        style: { width: 360, margin: '100px 120px' }
      }),
      h('output', { id: 'slider-events-output', hidden: true }, JSON.stringify(events))
    );
  }

  const root = ReactDOM.createRoot(document.querySelector('main'));
  ReactDOM.flushSync(() => root.render(h(Owner)));
}

/** Captures each profile in a new mouse or touch page. */
async function capture(browser, source, profiles) {
  const cases = {};
  for (const profile of profiles) {
    const page = await browser.newPage({
      viewport, locale, timezoneId: timeZone, hasTouch: profile.startsWith('touch')
    });
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', entry => {
      if (['warning', 'error'].includes(entry.type())) errors.push(entry.text());
    });
    try {
      await page.setContent('<main id="root"></main>');
      for (const content of source) await page.addScriptTag({ content });
      assert.equal(await page.evaluate(() => antd.version), version);
      await page.addScriptTag({ content: `(${mountFixture})(${JSON.stringify(profile)});` });
      cases[profile] = await observeSliderTriggerEvents(page, profile);
      assert.deepEqual(errors, [], profile);
    }
    finally {
      await page.close();
    }
  }
  return cases;
}

const [path, ...profiles] = process.argv.slice(2);
assert.ok(path, 'Pass the reference path');
const selected = profiles.length ? profiles : sliderTriggerProfiles;
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const cases = await capture(browser, scripts, selected);
  assert.deepEqual(await capture(browser, scripts, selected), cases);
  const reference = { ...antDesignReactReference, viewport, browser: browser.version(), repeat: 2 };
  writeFileSync(path, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
