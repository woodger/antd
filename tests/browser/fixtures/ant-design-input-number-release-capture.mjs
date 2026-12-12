// Captures number ownership when the owner releases value or replaces unrelated props.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  actOnInputNumberRelease,
  readInputNumberRelease
} from '../input-number/input-number-release-driver.ts';

const { version, locale, timeZone } = antDesignReactReference;
const viewport = { width: 900, height: 600 };
const scenarios = [
  {
    id: 'release-with-draft',
    initial: 4,
    defaultValue: 2,
    actions: ['fill:4.', 'release', 'fill:4', 'press:ArrowUp']
  },
  {
    id: 'release-after-taking-control',
    defaultValue: 2,
    actions: ['press:ArrowUp', 'set-zero', 'release', 'press:ArrowDown']
  },
  {
    id: 'release-exact-decimal',
    initial: '9007199254740993.000000000001',
    defaultValue: '2',
    stringMode: true,
    step: '0.000000000001',
    actions: ['release', 'step', 'press:ArrowUp']
  },
  {
    id: 'release-in-change',
    initial: 4,
    defaultValue: 2,
    releaseInChange: true,
    actions: ['fill:5']
  },
  {
    id: 'clamp-on-blur-with-replaced-props',
    defaultValue: 2,
    max: 5,
    omitValue: true,
    replaceOnChange: true,
    actions: ['fill:10', 'blur', 'press:ArrowDown']
  },
  {
    id: 'clamp-string-on-blur-with-replaced-props',
    defaultValue: '9007199254740993.000000000001',
    max: '9007199254740993.000000000002',
    stringMode: true,
    step: '0.000000000001',
    keepUndefinedValue: true,
    replaceOnChange: true,
    actions: ['fill:9007199254740993.000000000003', 'blur', 'press:ArrowDown']
  }
];

/** Mounts the official React build with owner controls that leave focus in the editor. */
async function mount(page, scripts, scenario) {
  await page.setContent('<!doctype html><main id="root"></main>');
  for (const content of scripts) {
    await page.addScriptTag({ content });
  }

  const actualVersion = await page.evaluate(scenario => {
    const { React, ReactDOM, antd } = window;
    const h = React.createElement;

    /** Exposes owner updates and records notifications from the live control. */
    function Owner() {
      const [value, setValue] = React.useState(scenario.initial);
      const [events, setEvents] = React.useState([]);
      const [replaced, setReplaced] = React.useState(false);
      const ownerProps = scenario.omitValue ? {} : { value };
      const displayProps = replaced ? { className: 'replaced-number-props' } : {};

      /** Appends a notification while the owner keeps authority over its value. */
      function record(...event) {
        setEvents(previous => [...previous, event]);
      }

      return h('form', { id: 'input-number-release-fixture' },
        h(antd.InputNumber, {
          'aria-label': 'Release number',
          name: 'number',
          ...ownerProps,
          ...displayProps,
          defaultValue: scenario.defaultValue,
          max: scenario.max,
          step: scenario.step,
          stringMode: scenario.stringMode,
          mode: scenario.stringMode ? 'spinner' : undefined,
          onChange(next) {
            record('change', next);
            if (scenario.releaseInChange) {
              setValue(undefined);
            }
            if (scenario.replaceOnChange) {
              setReplaced(true);
            }
          },
          onBlur: scenario.replaceOnChange ? () => record('blur') : undefined,
          onInput: text => record('input', text),
          onStep: (next, { offset, type, emitter }) => record('step', next, offset, type, emitter)
        }),
        h('button', { id: 'number-set-zero', type: 'button', onClick: () => setValue(0) },
          'Set zero'),
        h('button', { id: 'number-release', type: 'button', onClick: () => setValue(undefined) },
          'Release number'),
        h('button', { id: 'number-blur', type: 'button' }, 'Finish editing'),
        h('output', { id: 'number-events' }, JSON.stringify(events)));
    }

    const root = ReactDOM.createRoot(document.getElementById('root'));
    ReactDOM.flushSync(() => root.render(h(Owner)));
    return antd.version;
  }, scenario);
  assert.equal(actualVersion, version);
}

/** Records the source after its value and formatting effects have settled. */
async function capture(browser, scripts) {
  const profiles = [];
  for (const scenario of scenarios) {
    const page = await browser.newPage({ locale, timezoneId: timeZone, viewport });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) errors.push(message.text());
    });

    try {
      await mount(page, scripts, scenario);
      const frames = [];
      let previousEventCount = 0;

      for (const action of ['mount', ...scenario.actions]) {
        await actOnInputNumberRelease(page, action);
        await page.evaluate(() => new Promise(resolve => {
          requestAnimationFrame(() => requestAnimationFrame(resolve));
        }));

        const { events, ...state } = await readInputNumberRelease(page);
        if (action === 'blur') {
          assert.equal(await page.locator('.replaced-number-props').count(), 1, scenario.id);
        }
        frames.push({ action, ...state, events: events.slice(previousEventCount) });
        previousEventCount = events.length;
      }
      assert.deepEqual(errors, [], scenario.id);
      profiles.push({ scenario, frames });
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
    ...antDesignReactReference, rcInputNumber: '1.6.2', viewport, browser: browser.version(), repeat: 2
  };
  writeFileSync(output, JSON.stringify({ reference, profiles }, null, 2) + '\n');
}
finally {
  await browser.close();
}
