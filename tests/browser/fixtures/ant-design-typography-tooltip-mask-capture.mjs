// Repeats the dismissal profiles using the verified Ant Design React browser build.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import { popupMaskCss } from '../popup/popup-mask-driver.ts';
import {
  observeTypographyTooltipMask, typographyTooltipMaskProfiles
} from '../typography/typography-tooltip-mask-driver.ts';

const { version, revision, archives, dayjs, locale, timeZone } = antDesignReactReference;
const viewport = { width: 1024, height: 640 };

/** Renders clipped text and logs its uncontrolled visibility requests. */
function mountFixture(profile) {
  const { createElement: h } = React;
  const { ConfigProvider, Typography } = antd;
  const events = [];
  const output = document.getElementById('ellipsis-mask-events');

  /** Uses the named portal for the explicitly portaled profiles. */
  function getPopupContainer() {
    return document.getElementById('ellipsis-mask-portal');
  }

  /** Stores the public visibility callback in event order. */
  function recordVisibility(open) {
    events.push(open);
    output.textContent = JSON.stringify(events);
  }

  const tooltip = {
    title: 'Ellipsis hint',
    trigger: profile.localTrigger ? profile.trigger : undefined,
    mask: profile.mask ?? true,
    maskClosable: !profile.locked,
    getPopupContainer: profile.portal ? getPopupContainer : undefined,
    onOpenChange: recordVisibility
  };
  const defaults = profile.localTrigger ? undefined : {
    trigger: profile.trigger, unique: profile.shared, mouseEnterDelay: 0, mouseLeaveDelay: 0
  };
  const text = h(Typography.Text, {
    id: 'ellipsis-mask-anchor', tabIndex: 0, style: { display: 'inline-block', width: 95 },
    ellipsis: { tooltip }
  }, 'The quick brown fox jumped over a lazy dog that was ready for bed');

  const root = ReactDOM.createRoot(document.getElementById('root'));
  ReactDOM.flushSync(() => root.render(h(ConfigProvider, {
    theme: { token: { motion: false } }, tooltip: defaults
  }, text)));
}

/** Starts each profile on a clean page to keep focus and shared ownership independent. */
async function capture(browser, scripts) {
  const cases = {};
  for (const profile of typographyTooltipMaskProfiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId: timeZone });
    page.setDefaultTimeout(7500);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['error', 'warning'].includes(message.type())) errors.push(message.text());
    });

    try {
      await page.setContent(`<!doctype html><body style="margin:0"><div id="root"></div>
        <button id="ellipsis-mask-outside" type="button">Outside</button>
        <output id="ellipsis-mask-events">[]</output><div id="ellipsis-mask-portal"></div></body>`);
      for (const content of scripts) await page.addScriptTag({ content });
      assert.equal(await page.evaluate(() => antd.version), version);
      await page.addStyleTag({ content: popupMaskCss });
      await page.evaluate(mountFixture, profile);

      cases[profile.id] = await observeTypographyTooltipMask(page, profile);
      assert.deepEqual(errors, [], profile.id);
    }
    catch (error) {
      throw new Error(`Could not capture ${profile.id}`, { cause: error });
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
  const reference = { version, revision, archives, dayjs, viewport, locale, timeZone,
    browser: browser.version(), repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
