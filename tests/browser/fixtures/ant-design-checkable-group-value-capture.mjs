// Records the official Checkbox.Group and Radio.Group selection under owner changes.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  checkableGroupChoices, checkableGroupValueProfiles, observeCheckableGroupValue
} from '../checkable-group-value-driver.ts';

const { version, locale, timeZone } = antDesignReactReference;
const viewport = { width: 1024, height: 660 };

/** Renders the pinned checkable group under an owner that can decline and release selection. */
async function mount(page, scripts, profile) {
  await page.setContent('<main id="mount"></main>');
  for (const content of scripts) await page.addScriptTag({ content });
  const actual = await page.evaluate(({ profile, choices }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useState } = React;
    const { ConfigProvider, Checkbox, Radio } = antd;
    const checkbox = profile.family === 'checkbox';
    const Control = checkbox ? Checkbox : Radio;
    const Group = Control.Group;

    /** Updates unrelated props and retains the same group and inputs. */
    function Fixture() {
      const [owner, setOwner] = useState(profile.startsControlled ? 'owned' : 'local');
      const [revised, revise] = useState(false);
      const [events, setEvents] = useState([]);
      const defaultValue = revised ? false : 0;
      const props = {
        id: 'choice-owner-group',
        name: 'choice',
        rootClassName: revised ? 'revised' : '',
        defaultValue: checkbox ? [defaultValue] : defaultValue,
        onChange: next => setEvents(values => [...values, checkbox ? next : next.target.value]),
        ...owner === 'owned' ? { value: checkbox ? [false] : false } : {},
        ...profile.authored ? {} : { options: choices }
      };
      const children = profile.authored
        ? choices.map(({ value, label }) => h(Control, { key: String(value), value }, label))
        : null;

      return h(ConfigProvider, { theme: { token: { motion: false } } },
        h('label', null, 'Selection owner',
          h('select', { value: owner, onChange: event => setOwner(event.currentTarget.value) },
            h('option', { value: 'local' }, 'Local'), h('option', { value: 'owned' }, 'Owned'))),
        h('button', { type: 'button', onClick: () => revise(true) }, 'Update group props'),
        h('form', { id: 'choice-owner-form' }, h(Group, props, children)),
        h('output', { id: 'choice-owner-events', hidden: true }, JSON.stringify(events)));
    }

    const root = ReactDOM.createRoot(document.getElementById('mount'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, { profile, choices: checkableGroupChoices });
  assert.equal(actual, version);
}

/** Replays every case in an isolated page and rejects browser diagnostics. */
async function capture(browser, scripts) {
  const cases = {};
  for (const profile of checkableGroupValueProfiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId: timeZone, reducedMotion: 'reduce' });
    page.setDefaultTimeout(6500);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) errors.push(message.text());
    });

    try {
      await mount(page, scripts, profile);
      cases[profile.id] = await observeCheckableGroupValue(page, profile);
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
