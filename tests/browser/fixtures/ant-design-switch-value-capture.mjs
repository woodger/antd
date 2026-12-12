// Measures checked/value ownership on the official Switch without a Svelte binding adapter.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  observeSwitchValue, switchOwners, switchValueProfiles
} from '../switch/switch-value-driver.ts';

const { version, locale, timeZone } = antDesignReactReference;
const viewport = { width: 1024, height: 660 };

/** Mounts a native form with the pinned React Switch and a separate prop owner. */
async function mount(page, scripts, profile) {
  await page.setContent('<main id="mount"></main>');
  for (const content of scripts) await page.addScriptTag({ content });

  const actual = await page.evaluate(({ profile, owners }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useState } = React;
    const { ConfigProvider, Switch } = antd;

    /** Changes raw props in place and records the React callbacks from each native action. */
    function Fixture() {
      const [owner, setOwner] = useState(profile.start);
      const [revised, revise] = useState(false);
      const [events, setEvents] = useState([]);
      const defaults = profile.useDefaultValue
        ? { defaultValue: !revised }
        : { defaultChecked: !revised, defaultValue: revised };

      /** Retains primitive event data while the originating handler is running. */
      function record(kind, next, event) {
        const type = event.nativeEvent.type;
        setEvents(previous => [...previous, [kind, next, type]]);
      }

      return h(ConfigProvider, { theme: { token: { motion: false } } },
        h('label', null, 'Switch state owner',
          h('select', { value: owner, onChange: event => setOwner(event.currentTarget.value) },
            Object.keys(owners).map(mode => h('option', { key: mode, value: mode }, mode)))),
        h('button', { type: 'button', onClick: () => revise(true) }, 'Revise switch props'),
        h('form', null, h(Switch, {
          ...defaults,
          ...owners[owner],
          name: 'choice',
          'aria-label': 'Owned switch',
          className: revised ? 'revised' : '',
          classNames: ({ props }) => ({
            root: `incoming-checked-${props.checked} incoming-value-${props.value}`
          }),
          onChange: (next, event) => record('change', next, event),
          onClick: (next, event) => record('click', next, event)
        })),
        h('output', { id: 'switch-value-events', hidden: true }, JSON.stringify(events)));
    }

    const root = ReactDOM.createRoot(document.getElementById('mount'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, { profile, owners: switchOwners });
  assert.equal(actual, version);
}

/** Collects independent profiles and checks browser diagnostics for each mount. */
async function capture(browser, scripts) {
  const cases = {};
  for (const profile of switchValueProfiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId: timeZone, reducedMotion: 'reduce' });
    page.setDefaultTimeout(6500);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) errors.push(message.text());
    });

    try {
      await mount(page, scripts, profile);
      cases[profile.id] = await observeSwitchValue(page, profile);
      assert.deepEqual(errors, []);
    }
    catch (error) {
      throw new Error(profile.id, { cause: error });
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
