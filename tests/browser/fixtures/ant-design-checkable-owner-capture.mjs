// Records the official standalone Checkbox and Radio controls under ownership changes.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  checkableOwnerProfiles, initialChecked, observeCheckableOwner
} from '../checkable-owner-driver.ts';

const { version, locale, timeZone } = antDesignReactReference;
const viewport = { width: 1024, height: 660 };

/** Mounts the pinned controls inside a native form with a separate owner UI. */
async function mount(page, scripts, profile) {
  await page.setContent('<main id="mount"></main>');
  for (const content of scripts) await page.addScriptTag({ content });
  const actual = await page.evaluate(({ profile, defaultChecked }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useState } = React;
    const { Checkbox, ConfigProvider, Radio } = antd;
    const Component = profile.kind === 'checkbox' ? Checkbox
      : profile.id.startsWith('radio-button-') ? Radio.Button : Radio;
    const paired = profile.id === 'radio-peers';

    /** Changes props on the same control so the local state can be observed. */
    function Fixture() {
      const [owner, setOwner] = useState(profile.controlled ? 'off' : 'local');
      const [revised, revise] = useState(false);
      const [events, setEvents] = useState([]);
      const supplied = owner !== 'local';
      const checked = owner === 'on';

      /** Collects the request from the real RcCheckbox change event. */
      function record(label, event) {
        const requested = event.target.checked;
        setEvents(values => [...values, [label, requested]]);
      }

      return h(ConfigProvider, { theme: { token: { motion: false } } },
        h('label', null, 'Checkable owner',
          h('select', { value: owner, onChange: event => setOwner(event.currentTarget.value) },
            h('option', { value: 'local' }, 'Local'),
            h('option', { value: 'off' }, 'Force unchecked'),
            h('option', { value: 'on' }, 'Force checked'))),
        h('button', { type: 'button', onClick: () => revise(true) }, 'Update checkable props'),
        h('form', { id: 'checkable-owner-form' },
          h(Component, {
            name: 'choice', defaultChecked: revised ? !defaultChecked : defaultChecked,
            ...profile.kind === 'radio' ? { value: 'primary' } : {},
            className: revised ? 'revised' : '',
            ...supplied ? { checked } : {}, onChange: event => record('primary', event)
          }, 'Primary choice'),
          paired && h(Radio, {
            name: 'choice', value: 'neighbor', ...supplied ? { checked: !checked } : {},
            onChange: event => record('neighbor', event)
          }, 'Neighbor choice')),
        h('output', { id: 'checkable-owner-events', hidden: true }, JSON.stringify(events)));
    }

    const root = ReactDOM.createRoot(document.getElementById('mount'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, { profile, defaultChecked: initialChecked(profile) });
  assert.equal(actual, version);
}

/** Runs every owner profile in an independent page and verifies the browser diagnostics. */
async function capture(browser, scripts) {
  const cases = {};
  for (const profile of checkableOwnerProfiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId: timeZone, reducedMotion: 'reduce' });
    page.setDefaultTimeout(6500);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) errors.push(message.text());
    });

    try {
      await mount(page, scripts, profile);
      cases[profile.id] = await observeCheckableOwner(page, profile);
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
