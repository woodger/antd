// Records Rate star structure and tooltip actions from the verified React UMD build.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import {
  observeRateTooltipAnchors, rateTooltipHost, rateTooltipOptions, rateTooltipProfiles
} from '../rate/rate-tooltip-anchor-driver.ts';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';

const { version, locale, timeZone } = antDesignReactReference;
const viewport = { width: 1040, height: 580 };

/** Uses the public default rating, tooltips, and ConfigProvider settings in the source runtime. */
function mountFixture(profile) {
  const { createElement: h, useState } = React;
  const { Rate, ConfigProvider } = antd;

  /** Keeps the rating and event log alive while tooltip options change. */
  function Fixture() {
    const [phase, setPhase] = useState(0);
    const [events, setEvents] = useState([]);
    const emit = event => setEvents(previous => [...previous, event]);
    const appearance = { className: 'authored-trigger', style: { '--probe-trigger': 'red' } };
    const tooltips = getOptions(profile, phase, emit, getHost, appearance);
    return h(ConfigProvider, {
      theme: { token: { motion: false, marginXS: 11 } },
      tooltip: { mouseEnterDelay: 0, mouseLeaveDelay: 0 }
    },
    h('button', { id: 'rate-tooltip-next', onClick: () => setPhase(value => value + 1) }, 'Update'),
    h('button', { id: 'rate-tooltip-outside' }, 'Outside rating'),
    h('div', { style: { margin: '90px' } }, h(Rate, {
      id: 'rate-anchor', count: 3, defaultValue: 1, tooltips, onChange: value => emit(['change', value])
    })),
    h('div', { id: 'rate-tooltip-portal' }),
    h('output', { id: 'rate-tooltip-events', hidden: true }, JSON.stringify(events)));
  }

  const root = ReactDOM.createRoot(document.getElementById('root'));
  ReactDOM.flushSync(() => root.render(h(Fixture)));
}

/** Runs each public interaction sequence with isolated documents and popup state. */
async function capture(browser, scripts) {
  const cases = {};
  for (const profile of rateTooltipProfiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId: timeZone, reducedMotion: 'reduce' });
    page.setDefaultTimeout(6000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) errors.push(message.text());
    });

    try {
      await page.setContent('<main id="root"></main>');
      for (const content of scripts) await page.addScriptTag({ content });
      assert.equal(await page.evaluate(() => antd.version), version);
      await page.addScriptTag({ content: `const getOptions = ${rateTooltipOptions};
        const getHost = ${rateTooltipHost};
        (${mountFixture})(${JSON.stringify(profile)});` });
      cases[profile] = await observeRateTooltipAnchors(page, profile);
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
