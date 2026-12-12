// Captures a fresh choice matching a previous owner value or an earlier rejected request.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import { activateSegmentedOwner, readSegmentedOwner } from '../segmented/segmented-owner-driver.ts';

const { version, locale, timeZone } = antDesignReactReference;
const viewport = { width: 1000, height: 720 };
const scenarios = [
  {
    id: 'release-and-reselect-zero', owner: 'prop', initial: 0, defaultValue: 'week',
    actions: ['Release', 'Zero', 'Rerender', 'Weekly']
  },
  {
    id: 'release-and-repeat-rejected-choice', owner: 'prop', initial: 'month', reject: true,
    actions: ['Final', 'Release', 'Final', 'Reverse', 'Weekly']
  }
];

/** Installs the pinned runtime and mounts the owner form with its callback ledger. */
async function mount(page, scripts, scenario) {
  await page.setContent('<div id="probe"></div>');
  for (const content of scripts) {
    await page.addScriptTag({ content });
  }

  const actualVersion = await page.evaluate(scenario => {
    const { antd, React, ReactDOM } = window;
    const h = React.createElement;
    const options = [
      { label: 'Zero', value: 0 }, { label: 'Weekly', value: 'week' },
      { label: 'Monthly', value: 'month' }, { label: 'Final', value: 'end' }
    ];

    /** Allows local actions after an explicit release while preserving an owner's refusal. */
    function Owner() {
      const [value, setValue] = React.useState(scenario.initial);
      const [revision, setRevision] = React.useState(0);
      const [reverse, setReverse] = React.useState(false);
      const [events, setEvents] = React.useState([]);

      /** Records the initiating revision and applies the current owner's acceptance rule. */
      function change(next) {
        setEvents(previous => [...previous, ['change', revision, next]]);
        if (value !== undefined && !scenario.reject) {
          setValue(next);
        }
      }

      return h(antd.ConfigProvider, { theme: { token: { motion: false } } },
        h('form', { id: 'segmented-owner-form' },
          h(antd.Segmented, {
            id: 'owner-segmented', name: 'period', value, defaultValue: scenario.defaultValue,
            options: reverse ? [...options].reverse() : options, onChange: change,
            classNames: ({ props }) => ({
              root: 'owner-value-' + encodeURIComponent(JSON.stringify(props.value) ?? 'none')
            })
          }),
          h('button', { id: 'release', type: 'button', onClick: () => setValue(undefined) },
            'Release'),
          h('button', { id: 'rerender', type: 'button', onClick: () => setRevision(1) },
            'Rerender'),
          h('button', { id: 'reverse', type: 'button', onClick: () => setReverse(true) },
            'Reverse')),
        h('output', { id: 'segmented-owner-events' }, JSON.stringify(events)));
    }

    const root = ReactDOM.createRoot(document.getElementById('probe'));
    ReactDOM.flushSync(() => root.render(h(Owner)));
    return antd.version;
  }, scenario);
  assert.equal(actualVersion, version);
}

/** Waits for native radio state and the React owner's update to settle. */
async function readFrame(page) {
  await page.evaluate(() => new Promise(resolve => {
    requestAnimationFrame(() => requestAnimationFrame(resolve));
  }));
  return readSegmentedOwner(page);
}

/** Records per-action callback deltas in the existing Segmented owner format. */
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
        await activateSegmentedOwner(page, action);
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
    ...antDesignReactReference, rcSegmented: '1.4.0', viewport, browser: browser.version(), repeat: 2
  };
  writeFileSync(output, JSON.stringify({ reference, profiles }, null, 2) + '\n');
}
finally {
  await browser.close();
}
