// Records upstream selection and errors when an uncontrolled group changes multiple in place.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import { tagGroupModeOptions, tagGroupModeProfiles } from './tag-group-presets.ts';

const viewport = { width: 880, height: 660 };

/** Mounts a group whose owner supplies a valid default for the current selection mode. */
async function mount(page, scripts, profile) {
  await page.setContent('<!doctype html><div id="app"></div>');
  for (const content of scripts) await page.addScriptTag({ content });
  const version = await page.evaluate(({ initial, options }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useState } = React;

    /** Changes the mode of one mounted group and records its actual change events. */
    function Fixture() {
      const [multiple, setMultiple] = useState(false);
      const [events, setEvents] = useState([]);
      return h('main', {},
        h('button', { type: 'button', onClick: () => setMultiple(!multiple) },
          'Change selection mode'),
        h(antd.Tag.CheckableTagGroup, {
          multiple, options, defaultValue: multiple ? [initial] : initial,
          onChange: value => setEvents(previous => [...previous, value])
        }),
        h('output', { id: 'events' }, JSON.stringify(events)));
    }

    ReactDOM.flushSync(() => {
      ReactDOM.createRoot(document.getElementById('app')).render(h(Fixture));
    });
    return antd.version;
  }, { initial: profile.initial.value, options: tagGroupModeOptions(profile) });
  assert.equal(version, antDesignReactReference.version);
}

/** Captures the selected options, change payloads, and a possible render failure. */
async function observe(page) {
  return page.evaluate(() => {
    const root = document.querySelector('.ant-tag-checkable-group');
    const output = document.getElementById('events');
    return {
      mounted: Boolean(root),
      selected: [...(root?.querySelectorAll('.ant-tag-checkable-checked') ?? [])]
        .map(tag => tag.textContent),
      events: output ? JSON.parse(output.textContent) : null
    };
  });
}

/** Uses fresh documents for each prior selection so one failing render cannot affect the rest. */
async function capture(browser, scripts) {
  const { locale, timeZone: timezoneId } = antDesignReactReference;
  const cases = {};
  for (const profile of tagGroupModeProfiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId });
    page.setDefaultTimeout(8000);
    const errors = [];
    const consoleMessages = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['error', 'warning'].includes(message.type())) {
        consoleMessages.push({ type: message.type(), text: message.text().split('\n')[0] });
      }
    });
    try {
      await mount(page, scripts, profile);
      const before = await observe(page);
      await page.getByRole('button', { name: 'Change selection mode', exact: true }).click();
      const switched = await observe(page);
      let afterAdding = null;
      if (switched.mounted) {
        const addition = page.locator('.ant-tag-checkable')
          .getByText(profile.addition.label, { exact: true });
        await addition.click();
        afterAdding = await observe(page);
      }
      cases[profile.name] = { before, switched, afterAdding, errors, consoleMessages };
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
  const reference = { ...antDesignReactReference, browser: browser.version(), viewport, repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
