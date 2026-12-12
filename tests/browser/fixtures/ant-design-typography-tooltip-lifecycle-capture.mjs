// Records the ellipsis tooltip's public events and mounted content from the official React build.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  lifecycleExpansion, lifecycleProfiles, lifecycleText, lifecycleTooltipVisibility,
  observeTypographyTooltipLifecycle
} from '../typography/typography-tooltip-lifecycle-driver.ts';

const { version, locale, timeZone } = antDesignReactReference;
const viewport = { width: 1120, height: 640 };

/** Mounts one Typography owner with a narrow or wide field and an interactive tooltip. */
async function mount(page, scripts, profile) {
  await page.setContent('<main id="mount"></main><output id="tooltip-lifecycle-events" hidden>[]</output>');
  for (const content of scripts) await page.addScriptTag({ content });

  const initialVisibility = lifecycleTooltipVisibility(profile, false);
  const changedVisibility = lifecycleTooltipVisibility(profile, true);
  const actualVersion = await page.evaluate(({ profile, expandable, text, initial, updated }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useState } = React;
    const { ConfigProvider, Typography } = antd;
    const events = [];
    const output = document.getElementById('tooltip-lifecycle-events');

    /** Records visibility requests and completed states in callback order. */
    function notify(event) {
      events.push(event);
      output.textContent = JSON.stringify(events);
    }

    /** Updates the same logical owner while changing only its ellipsis or tooltip configuration. */
    function Fixture() {
      const [changed, setChanged] = useState(false);
      const title = profile === 'title-off' && changed ? null : h('input', {
        id: 'tooltip-draft', 'aria-label': 'Popup draft', defaultValue: 'Initial popup draft'
      });
      const ellipsis = profile === 'ellipsis-off' && changed ? false : {
        ...(expandable ? { expandable, expanded: changed, symbol: 'More' } : {}),
        tooltip: {
          title,
          ...(changed ? updated : initial),
          onOpenChange: next => notify([next]),
          afterOpenChange: profile.startsWith('release-') ? next => notify(['settled', next]) : undefined
        }
      };
      const isText = profile === 'ellipsis-off';
      const Component = isText ? Typography.Text : Typography.Paragraph;
      const style = {
        display: isText ? 'inline-block' : undefined,
        width: profile === 'fits' && !changed ? 850 : 190
      };
      return h(ConfigProvider, { theme: { token: { motion: false } } },
        h('button', { id: 'lifecycle-toggle', type: 'button', onClick: () => setChanged(value => !value) },
          'Change ellipsis'),
        h(Component, { id: 'lifecycle-text', tabIndex: 0, style, ellipsis }, text));
    }

    const root = ReactDOM.createRoot(document.getElementById('mount'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, {
    profile, expandable: lifecycleExpansion(profile), text: lifecycleText,
    initial: initialVisibility, updated: changedVisibility
  });
  assert.equal(actualVersion, version);
}

/** Keeps each profile and its browser diagnostics isolated between runs. */
async function capture(browser, scripts) {
  const cases = {};
  for (const profile of lifecycleProfiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId: timeZone, reducedMotion: 'reduce' });
    page.setDefaultTimeout(6000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) errors.push(message.text());
    });
    try {
      await mount(page, scripts, profile);
      cases[profile] = await observeTypographyTooltipLifecycle(page, profile);
      assert.deepEqual(errors, [], profile);
    }
    catch (error) {
      throw new Error(profile, { cause: error });
    }
    finally {
      await page.close();
    }
  }
  return cases;
}

const output = process.argv[2];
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
