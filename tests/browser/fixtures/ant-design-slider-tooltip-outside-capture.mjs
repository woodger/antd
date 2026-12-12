// Captures native press timing against the verified Ant Design React bundle.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  observeSliderTooltipOutside,
  pauseSliderTooltipOutsideClock,
  sliderTooltipOutsideProfiles
} from '../slider/slider-tooltip-outside-driver.ts';

const { version, locale, timeZone } = antDesignReactReference;
const viewport = { width: 950, height: 680 };

/** Mounts the public Slider with the same controls and controlled tooltip as the Svelte fixture. */
function mountFixture(profile) {
  const { React, ReactDOM, antd } = window;
  const { useState, createElement: h } = React;
  const { ConfigProvider, Slider } = antd;

  /** Keeps the visibility owner and the callback journal mounted when it closes the tooltip. */
  function Fixture() {
    const [open, setOpen] = useState(profile.open ?? true);
    const [requests, setRequests] = useState([]);
    const tooltip = {
      open, arrow: false, trigger: profile.trigger,
      ...(profile.action ? { action: profile.action } : {}),
      showAction: profile.showAction, hideAction: profile.hideAction,
      mask: profile.mask, maskClosable: !profile.mask,
      onOpenChange: request
    };

    /** Captures every request, even when the owner keeps the previous open value. */
    function request(next) {
      setRequests(previous => [...previous, next]);
      if (profile.accept) setOpen(next);
    }

    return h(ConfigProvider, {
      theme: { token: { motion: false } },
      tooltip: profile.provider || profile.shared
        ? { trigger: profile.provider, unique: profile.shared } : undefined
    },
    h('button', { type: 'button', id: 'slider-outside-before' }, 'Before'),
    h('div', { id: 'slider-outside-owner', style: { width: 300, margin: 80 } }, h(Slider, {
      range: profile.range,
      defaultValue: profile.range ? [30, 65] : 30,
      ariaLabelForHandle: profile.range ? ['Amount', 'End'] : 'Amount',
      tooltip
    })),
    profile.otherRange && h('div', { id: 'slider-outside-other', style: { width: 300, margin: 80 } },
      h(Slider, {
        range: true, defaultValue: [20, 70], ariaLabelForHandle: ['Other start', 'Other end'],
        tooltip: { formatter: null, open: false }
      })),
    h('button', {
      type: 'button', id: 'slider-outside-button',
      onMouseDown: event => event.preventDefault()
    }, 'Outside'),
    h('output', { id: 'slider-outside-events' }, JSON.stringify(requests)));
  }

  const root = ReactDOM.createRoot(document.getElementById('root'));
  ReactDOM.flushSync(() => root.render(h(Fixture)));
}

/** Starts each profile with a fresh pointer, focus and browser clock. */
async function capture(browser, scripts) {
  const cases = {};
  for (const profile of sliderTooltipOutsideProfiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId: timeZone, hasTouch: true });
    page.setDefaultTimeout(7500);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (message.type() === 'error' || message.type() === 'warning') errors.push(message.text());
    });
    try {
      await page.setContent('<!doctype html><div id="root"></div>');
      await pauseSliderTooltipOutsideClock(page);
      for (const script of scripts) await page.addScriptTag({ content: script });
      assert.equal(await page.evaluate(() => window.antd.version), version);
      await page.evaluate(mountFixture, profile);
      cases[profile.id] = await observeSliderTooltipOutside(page, profile);
      assert.deepEqual(errors, [], profile.id);
    }
    catch (error) {
      throw new Error('Could not capture Slider tooltip presses for ' + profile.id, { cause: error });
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
