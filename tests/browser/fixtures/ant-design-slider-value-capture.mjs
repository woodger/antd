// Captures Slider ownership and request completion from the pinned React build.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import { observeSliderValue, sliderValueProfiles } from '../slider/slider-value-driver.ts';

const { version, locale, timeZone } = antDesignReactReference;
const viewport = { width: 1024, height: 660 };

/** Installs the upstream Slider in a form with a separate owner UI. */
async function mount(page, scripts, profile) {
  await page.setContent('<main id="mount"></main>');
  for (const content of scripts) await page.addScriptTag({ content });

  const actual = await page.evaluate(profile => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useState } = React;
    const { ConfigProvider, Slider } = antd;

    /** Replaces the controlled value while retaining the same Slider instance. */
    function Fixture() {
      const [owner, setOwner] = useState('local');
      const [value, setValue] = useState(profile.fixed);
      const [revised, revise] = useState(false);
      const [events, setEvents] = useState([]);

      /** Captures the callback value independently of future owner changes. */
      function record(kind, next) {
        const snapshot = Array.isArray(next) ? [...next] : next;
        setEvents(previous => [...previous, [kind, snapshot]]);
      }

      return h(ConfigProvider, { theme: { token: { motion: false } } },
        h('label', null, 'Slider value owner',
          h('select', { value: owner, onChange: event => setOwner(event.currentTarget.value) },
            ['local', 'fixed', 'accept', 'empty'].map(mode =>
              h('option', { key: mode, value: mode }, mode)))),
        h('button', { type: 'button', onClick: () => revise(true) }, 'Revise slider props'),
        h('form', { id: 'slider-value-form' }, h(Slider, {
          range: profile.range,
          defaultValue: revised ? profile.revised : profile.initial,
          ...owner === 'local' ? {} : { value: owner === 'empty' ? null : value },
          min: 10,
          max: 100,
          step: 5,
          className: revised ? 'revised' : '',
          style: { width: 360, margin: 40 },
          tooltip: { open: false },
          onChange: next => {
            record('change', next);
            if (owner === 'accept') setValue(next);
          },
          onChangeComplete: next => record('complete', next)
        })),
        h('output', { id: 'slider-value-events', hidden: true }, JSON.stringify(events)));
    }

    const root = ReactDOM.createRoot(document.getElementById('mount'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, profile);
  assert.equal(actual, version);
}

/** Retains the entire raw measurement across independent browser pages. */
async function capture(browser, scripts) {
  const cases = {};
  for (const profile of sliderValueProfiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId: timeZone, reducedMotion: 'reduce' });
    page.setDefaultTimeout(6500);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) errors.push(message.text());
    });
    try {
      await mount(page, scripts, profile);
      cases[profile.id] = await observeSliderValue(page, profile);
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
