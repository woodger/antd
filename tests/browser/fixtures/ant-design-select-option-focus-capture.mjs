// Captures pointer selection and retained focus in the pinned React Select.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  selectOptionFocusModes, selectOptionFocusOptions, selectOptionFocusTargets
} from './select-option-focus-cases.ts';
import { observeSelectOptionFocus } from '../select/select-option-focus-driver.ts';

/** Mounts a controlled Select and the outside control that opens it. */
async function mount(page, scripts, mode) {
  await page.setContent('<!doctype html><div id="app"></div>');
  for (const content of scripts) {
    await page.addScriptTag({ content });
  }
  const version = await page.evaluate(({ mode, options }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: element, useState } = React;

    /** Keeps the owner in control of visibility and records its close requests. */
    function Fixture() {
      const [open, setOpen] = useState(false);
      const [value, setValue] = useState();
      const [requests, setRequests] = useState([]);

      /** Records the requested visibility while the outside control owns the actual state. */
      function handleOpenChange(next) {
        setRequests(previous => [...previous, next]);
      }

      return element(antd.ConfigProvider, { theme: { token: { motion: false } } },
        element(antd.Select, {
          'aria-label': 'Open choice', mode: mode === 'single' ? undefined : mode,
          options, open, showSearch: true, onChange: setValue, onOpenChange: handleOpenChange
        }),
        element('button', { type: 'button', id: 'select-open-toggle', onClick: () => setOpen(!open) },
          'Toggle owner open'),
        element('output', { id: 'select-open-changes' }, JSON.stringify(value)),
        element('output', { id: 'select-open-events' }, JSON.stringify(requests)));
    }

    const root = ReactDOM.createRoot(document.getElementById('app'));
    ReactDOM.flushSync(() => root.render(element(Fixture)));
    return antd.version;
  }, { mode, options: selectOptionFocusOptions });
  assert.equal(version, antDesignReactReference.version);
}

/** Repeats every focus and selection profile in its own browser page. */
async function capture(browser, scripts) {
  const { locale, timeZone: timezoneId } = antDesignReactReference;
  const profiles = selectOptionFocusModes.flatMap(mode =>
    selectOptionFocusTargets.map(focus => ({ mode, focus })));
  const cases = {};
  for (const { mode, focus } of profiles) {
    const page = await browser.newPage({ viewport: { width: 1200, height: 1000 }, locale, timezoneId });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) errors.push(message.text());
    });

    try {
      const key = mode + '-' + focus;
      await mount(page, scripts, mode);
      cases[key] = await observeSelectOptionFocus(page, focus);
      assert.deepEqual(errors, [], key);
    }
    finally {
      await page.close();
    }
  }
  return cases;
}

const output = process.argv[2];
assert.ok(output, 'Pass the output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
  args: process.platform === 'linux' ? ['--enable-gpu', '--use-angle=vulkan'] : ['--enable-gpu']
});
try {
  const cases = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), cases);
  const { version, revision, archives, dayjs } = antDesignReactReference;
  const reference = { version, revision, archives, dayjs, browser: browser.version(), repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
