// Records visibility and callback order around missing titles in the verified React runtime.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import {
  observeTooltipTitleGate, tooltipTitleGateOptions, tooltipTitleGateProfiles
} from '../tooltip/tooltip-title-gate-driver.ts';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';

const { version, locale, timeZone } = antDesignReactReference;
const viewport = { width: 1040, height: 580 };

/** Mounts the original trigger with the same inputs and title update as the package fixture. */
function mountFixture(profile) {
  const { createElement: h, useState } = React;
  const { ConfigProvider, Tooltip } = antd;

  function Fixture() {
    const [title, setTitle] = useState();
    const [events, setEvents] = useState([]);
    const options = getOptions(profile, title, next => setEvents(previous => [...previous, next]));
    return h(ConfigProvider, { theme: { token: { motion: false } }, tooltip: {} },
      h('div', { style: { margin: '80px 180px' } },
        h('button', { id: 'tooltip-title-next', onClick: () => setTitle('Help') }, 'Add title'),
        h(Tooltip, options, h('button', { id: 'tooltip-title-trigger' }, 'Title trigger')),
        h('output', { id: 'tooltip-title-events', hidden: true }, JSON.stringify(events))
      )
    );
  }

  const root = ReactDOM.createRoot(document.getElementById('root'));
  ReactDOM.flushSync(() => root.render(h(Fixture)));
}

/** Runs each profile with a new document and checks the runtime diagnostics. */
async function capture(browser, scripts) {
  const cases = {};
  for (const profile of tooltipTitleGateProfiles) {
    const page = await browser.newPage({
      viewport, locale, timezoneId: timeZone, reducedMotion: 'reduce'
    });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['error', 'warning'].includes(message.type())) errors.push(message.text());
    });

    try {
      await page.setContent('<main id="root"></main>');
      for (const content of scripts) await page.addScriptTag({ content });
      assert.equal(await page.evaluate(() => antd.version), version);
      await page.addScriptTag({ content: `const getOptions = ${tooltipTitleGateOptions};
        (${mountFixture})(${JSON.stringify(profile)});` });
      cases[profile] = await observeTooltipTitleGate(page, profile);
      assert.deepEqual(errors, [], profile);
    }
    finally {
      await page.close();
    }
  }
  return cases;
}

const output = process.argv[2];
assert.ok(output, 'Pass the reference output path');
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const scripts = loadAntDesignReactScripts();
  const cases = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), cases);

  const reference = { ...antDesignReactReference, viewport, browser: browser.version(), repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
