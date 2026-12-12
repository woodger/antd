// Records focus transfers and independent hover and focus actions in the published React build.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  focusText, observeTypographyTooltipFocus, typographyTooltipFocusProfiles
} from '../typography/typography-tooltip-focus-driver.ts';

const viewport = { width: 1120, height: 640 };

/** Renders the same clipped text, separately focusable title, and callback log. */
function mount({ profile, text }) {
  const { createElement: h } = React;
  const { ConfigProvider, Typography } = antd;
  const output = document.getElementById('ellipsis-focus-events');
  const events = [];

  /** Preserves the relative order of visibility requests and completions. */
  function record(...event) {
    events.push(event);
    output.textContent = JSON.stringify(events);
  }

  /** Returns the committed host in the explicitly portaled case. */
  function getPopupContainer() {
    return document.getElementById('ellipsis-focus-host');
  }

  const trigger = profile.trigger === 'mixed' ? ['hover', 'focus'] : 'focus';
  const tooltip = {
    title: h('button', { id: 'ellipsis-focus-content', type: 'button' }, 'Tooltip content'),
    trigger: profile.inherited ? undefined : trigger,
    getPopupContainer: profile.portal ? getPopupContainer : undefined,
    mouseEnterDelay: 0,
    mouseLeaveDelay: 0,
    onOpenChange: open => record('request', open),
    afterOpenChange: open => record('after', open)
  };
  const Component = profile.css ? Typography.Text : Typography.Paragraph;
  const ellipsis = profile.css ? { tooltip } : { suffix: '…', tooltip };
  const anchor = h(Component, {
    id: 'ellipsis-focus-text', tabIndex: 0, ellipsis,
    style: { display: profile.css ? 'inline-block' : undefined, width: 88, margin: '150px 80px' }
  }, text);
  const provider = h(ConfigProvider, {
    theme: { token: { motion: false } },
    tooltip: profile.inherited ? { trigger } : undefined
  }, anchor);

  const root = ReactDOM.createRoot(document.getElementById('root'));
  ReactDOM.flushSync(() => root.render(provider));
  return antd.version;
}

/** Starts each profile on a clean page with the pinned scripts and the same motion settings. */
async function capture(browser, scripts) {
  const { locale, timeZone: timezoneId, version } = antDesignReactReference;
  const cases = {};
  for (const [name, profile] of Object.entries(typographyTooltipFocusProfiles)) {
    const page = await browser.newPage({ viewport, locale, timezoneId, reducedMotion: 'reduce' });
    page.setDefaultTimeout(7500);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) errors.push(message.text());
    });

    try {
      await page.setContent(`<!doctype html><div id="root"></div>
        <button id="ellipsis-focus-outside" type="button">Outside</button>
        <output id="ellipsis-focus-events" hidden>[]</output><div id="ellipsis-focus-host"></div>`);
      for (const content of scripts) await page.addScriptTag({ content });
      assert.equal(await page.evaluate(mount, { profile, text: focusText }), version);
      cases[name] = await observeTypographyTooltipFocus(page, profile);
      assert.deepEqual(errors, [], name);
    }
    finally {
      await page.close();
    }
  }
  return cases;
}

const [output] = process.argv.slice(2);
assert.ok(output, 'Pass the reference output path');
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
