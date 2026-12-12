// Records sorter Tooltip visibility and sort notifications in the verified React build.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  observeSorterTooltipContent, sorterTooltipContentOptions, sorterTooltipContentProfiles
} from '../table/table-sorter-tooltip-content-driver.ts';

const { version, locale, timeZone } = antDesignReactReference;
const viewport = { width: 1040, height: 580 };

/** Mounts the real Table and uses the shared public options and action sequence. */
function mountFixture(profile) {
  const { React, ReactDOM, antd } = window;
  const { createElement: h, useState } = React;
  const { ConfigProvider, Table } = antd;
  const dataSource = [{ key: 0, score: 2 }, { key: 1, score: 1 }];

  /** Updates the options on the existing table and records both callback families. */
  function Fixture() {
    const [step, setStep] = useState(0);
    const [events, setEvents] = useState([]);
    const record = event => setEvents(previous => [...previous, event]);
    const options = getOptions(profile, step, next => record(['tooltip', next]));
    const columns = [{
      key: 'score',
      title: 'Score',
      dataIndex: 'score',
      sorter: (left, right) => left.score - right.score,
      showSorterTooltip: profile.target === 'sorter-icon' ? options : undefined
    }];

    return h('section', {
      'data-table-sorter-tooltip-fixture': '',
      style: { margin: '115px 65px', width: 450 }
    },
    h(ConfigProvider, { theme: { token: { motion: false } } }, h(Table, {
      columns, dataSource, pagination: false,
      showSorterTooltip: profile.target === 'full-header' ? options : undefined,
      onChange: (_pagination, _filters, sorter) => record(['sort', sorter.order ?? null])
    })),
    h('output', { 'data-sorter-tooltip-events': '' }, JSON.stringify(events)),
    h('button', {
      id: 'sorter-tooltip-step', type: 'button', onClick: () => setStep(previous => previous + 1)
    }, 'Change hint options'));
  }

  const root = ReactDOM.createRoot(document.getElementById('root'));
  ReactDOM.flushSync(() => root.render(h(Fixture)));
}

/** Runs each profile with isolated state and checks the runtime diagnostics. */
async function capture(browser, scripts) {
  const cases = {};
  for (const profile of sorterTooltipContentProfiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId: timeZone, reducedMotion: 'reduce' });
    page.setDefaultTimeout(6000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['error', 'warning'].includes(message.type())) errors.push(message.text());
    });

    try {
      await page.setContent('<main id="root"></main>');
      for (const content of scripts) await page.addScriptTag({ content });
      assert.equal(await page.evaluate(() => antd.version), version);
      await page.addScriptTag({ content: `const getOptions = ${sorterTooltipContentOptions};
        (${mountFixture})(${JSON.stringify(profile)});` });
      cases[profile.id] = await observeSorterTooltipContent(page, profile);
      assert.deepEqual(errors, [], profile.id);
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
