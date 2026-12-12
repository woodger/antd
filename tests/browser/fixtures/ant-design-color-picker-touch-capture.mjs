// Records real touch input from the pinned React palette for each owner and trigger mode.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import { pauseColorPickerClock } from '../color-picker-popover-metrics.ts';
import {
  colorPickerTouchProfiles, observeColorPickerTouch
} from '../color-picker/color-picker-touch-driver.ts';

const { version, locale, timeZone } = antDesignReactReference;
const viewport = { width: 900, height: 700 };

/** Mounts the upstream component with the same visible trigger and palette controls. */
function mountFixture(profile) {
  const { createElement: h, useState } = React;
  const { ConfigProvider, ColorPicker } = antd;

  /** Stores proposals separately from actual controlled visibility. */
  function Fixture() {
    const [requests, setRequests] = useState([]);
    const provider = {
      theme: { token: { motion: false } },
      popover: profile.zeroDelay ? { mouseEnterDelay: 0, mouseLeaveDelay: 0 } : undefined
    };
    const trigger = profile.customTrigger && h('button', {
      type: 'button', id: 'touch-trigger', disabled: profile.disabled
    }, 'Pick a color');

    /** Retains the original palette and adds a common press target. */
    function panelRender(panel) {
      return h(React.Fragment, null, panel,
        h('button', { type: 'button', id: 'touch-inside' }, 'Inside'));
    }

    return h(ConfigProvider, provider,
      h('div', { style: { margin: '120px 100px' } }, h(ColorPicker, {
        trigger: profile.trigger, open: profile.open, disabled: profile.disabled,
        defaultValue: '#1677ff', classNames: { popup: { root: 'touch-palette' } },
        panelRender, onOpenChange: open => setRequests(previous => [...previous, open])
      }, trigger)),
      h('button', { type: 'button', id: 'touch-outside' }, 'Outside'),
      h('output', { id: 'touch-events' }, JSON.stringify(requests)));
  }

  const root = ReactDOM.createRoot(document.getElementById('root'));
  ReactDOM.flushSync(() => root.render(h(Fixture)));
}

/** Runs every profile in its own document with the verified published scripts. */
async function capture(browser, scripts) {
  const cases = {};
  for (const profile of colorPickerTouchProfiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId: timeZone, hasTouch: true });
    page.setDefaultTimeout(7500);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['error', 'warning'].includes(message.type())) errors.push(message.text());
    });

    try {
      await page.setContent('<!doctype html><body style="margin:0"><div id="root"></div></body>');
      await pauseColorPickerClock(page);
      for (const content of scripts) await page.addScriptTag({ content });
      assert.equal(await page.evaluate(() => antd.version), version);
      await page.evaluate(mountFixture, profile);
      cases[profile.id] = await observeColorPickerTouch(page, profile);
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
