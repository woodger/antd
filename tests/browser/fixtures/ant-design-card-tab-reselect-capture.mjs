// Captures fresh Card tab requests that repeat an earlier owner key or rejected request.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import { activateCardTabOwner, readCardTabOwner } from '../card/card-tab-owner-driver.ts';

const { version, locale, timeZone } = antDesignReactReference;
const viewport = { width: 1000, height: 720 };
const scenarios = [
  {
    id: 'release-and-repeat-tab-request', top: 'beta', defaultKey: 'gamma',
    actions: ['Alpha', 'release top', 'Alpha', 'Gamma']
  },
  {
    id: 'release-and-reselect-empty-key', top: '', empty: true,
    actions: ['set top gamma', 'release top', 'Empty key']
  },
  {
    id: 'remount-and-repeat-tab-request', top: 'beta', defaultKey: 'gamma',
    actions: ['Alpha', 'toggle tabs', 'release top', 'toggle tabs', 'Alpha']
  }
];

/** Mounts the published Card with a separately controlled top-level tab key. */
async function mount(page, scripts, scenario) {
  await page.setContent('<main id="probe"></main>');
  for (const content of scripts) {
    await page.addScriptTag({ content });
  }

  const actualVersion = await page.evaluate(scenario => {
    const { React, ReactDOM, antd } = window;
    const h = React.createElement;
    const items = [
      { key: 'alpha', label: 'Alpha' },
      { key: 'beta', label: 'Beta' },
      { key: 'gamma', label: 'Gamma' }
    ];
    if (scenario.empty) {
      items.push({ key: '', label: 'Empty key' });
    }

    /** Records requests without accepting a controlled activation in the owner. */
    function Owner() {
      const [top, setTop] = React.useState(scenario.top);
      const [visible, setVisible] = React.useState(true);
      const [events, setEvents] = React.useState([]);

      return h(antd.ConfigProvider, { theme: { token: { motion: false } } },
        h(antd.Card, {
          id: 'card-owner-root',
          tabList: visible ? items : undefined,
          activeTabKey: top,
          tabProps: {
            defaultActiveKey: scenario.defaultKey ?? 'gamma',
            animated: false,
            onTabClick: key => setEvents(previous => [...previous, ['click', 0, key]])
          },
          classNames: ({ props }) => ({ root: 'owner-top-' + (props.activeTabKey ?? 'none') }),
          onTabChange: key => setEvents(previous => [...previous, ['change', 0, key]])
        }, h('p', { id: 'card-owner-body' }, 'Card body')),
        h('button', { id: 'owner-top-set', type: 'button', onClick: () => setTop('gamma') },
          'Set top key'),
        h('button', { id: 'owner-top-release', type: 'button', onClick: () => setTop(undefined) },
          'Release top key'),
        h('button', {
          id: 'owner-toggle', type: 'button', onClick: () => setVisible(previous => !previous)
        }, 'Toggle tabs'),
        h('output', { id: 'card-tab-events' }, JSON.stringify(events)));
    }

    const root = ReactDOM.createRoot(document.getElementById('probe'));
    ReactDOM.flushSync(() => root.render(h(Owner)));
    return antd.version;
  }, scenario);
  assert.equal(actualVersion, version);
}

/** Samples the tab and Card after their selection effects settle. */
async function readFrame(page) {
  await page.evaluate(() => new Promise(resolve => {
    requestAnimationFrame(() => requestAnimationFrame(resolve));
  }));
  return readCardTabOwner(page);
}

/** Replays the owner actions and records callback deltas without adapting the source state. */
async function capture(browser, scripts) {
  const profiles = [];
  for (const scenario of scenarios) {
    const page = await browser.newPage({ viewport, locale, timezoneId: timeZone });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) {
        errors.push(message.text());
      }
    });

    try {
      await mount(page, scripts, scenario);
      const initial = await readFrame(page);
      let previousEvents = initial.events.length;
      const frames = [];
      for (const action of scenario.actions) {
        await activateCardTabOwner(page, action);
        const { events, ...state } = await readFrame(page);
        frames.push({ action, ...state, events: events.slice(previousEvents) });
        previousEvents = events.length;
      }
      assert.deepEqual(errors, [], scenario.id);
      profiles.push({ scenario, initial, frames, errors });
    }
    finally {
      await page.close();
    }
  }
  return profiles;
}

const output = process.argv[2];
assert.ok(output, 'Pass the reference output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });

try {
  const profiles = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), profiles);
  const reference = {
    ...antDesignReactReference, rcTabs: '1.13.0', viewport, browser: browser.version(), repeat: 2
  };
  writeFileSync(output, JSON.stringify({ reference, profiles }, null, 2) + '\n');
}
finally {
  await browser.close();
}
