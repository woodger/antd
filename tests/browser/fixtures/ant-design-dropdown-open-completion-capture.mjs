// Records the lifecycle callback exposed by the verified Ant Design React UMD.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import {
  dropdownCompletionCss, dropdownCompletionProfiles, getDropdownCompletionOptions,
  observeDropdownCompletion
} from '../dropdown/dropdown-open-completion-driver.ts';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';

const { version, revision, archives, dayjs, locale, timeZone } = antDesignReactReference;
const viewport = { width: 1000, height: 680 };

/** Mounts the controlled owner used to observe Dropdown and its callback. */
function mountFixture(options) {
  const { createElement: h, useState } = React;
  const { ConfigProvider, Dropdown } = antd;

  /** Leaves the log mounted after the Dropdown has been removed. */
  function Fixture() {
    const [open, setOpen] = useState(options.initiallyOpen);
    const [mounted, setMounted] = useState(true);
    const [updated, setUpdated] = useState(false);
    const [events, setEvents] = useState([]);

    /** Records a request before the controlled owner accepts or declines it. */
    function onOpenChange(next, { source }) {
      setEvents(previous => [...previous, ['request', next, source]]);
      if (options.acceptRequests) setOpen(next);
    }

    /** Checks whether the callback can inspect the panel and whether it is painted at that point. */
    function afterOpenChange(next) {
      const panel = document.querySelector('.completion-popup');
      const listener = updated ? 'updated' : 'initial';
      const entry = ['after', listener, next, Boolean(panel?.isConnected),
        panel?.checkVisibility() ?? false];
      setEvents(previous => [...previous, entry]);
    }

    /** Supplies the child used to verify that its animation end is ignored. */
    function popupRender() {
      return h('button', { type: 'button', id: 'completion-content' }, 'Content');
    }

    return h(ConfigProvider, { theme: { token: { motion: options.animated } } },
      h('button', { id: 'completion-open', onClick: () => setOpen(true) }, 'Open by owner'),
      h('button', { id: 'completion-close', onClick: () => setOpen(false) }, 'Close by owner'),
      h('button', { id: 'completion-replace', onClick: () => setUpdated(true) }, 'Replace listener'),
      h('button', { id: 'completion-remove', onClick: () => setMounted(false) }, 'Remove owner'),
      mounted && h('div', { style: { margin: 100 } }, h(Dropdown, {
        open, trigger: ['click'], rootClassName: 'completion-popup', popupRender,
        forceRender: options.forceRender, destroyOnHidden: options.destroyOnHidden,
        transitionName: options.customMotion ? 'completion-motion' : undefined,
        onOpenChange, afterOpenChange
      }, h('button', { id: 'completion-trigger' }, 'Dropdown'))),
      h('output', { id: 'completion-events', hidden: true }, JSON.stringify(events))
    );
  }

  const root = ReactDOM.createRoot(document.getElementById('root'));
  ReactDOM.flushSync(() => root.render(h(Fixture)));
}

/** Uses fresh browser state for each independently verified capture. */
async function capture(browser, scripts, profiles) {
  const cases = {};
  for (const profile of profiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId: timeZone });
    page.setDefaultTimeout(7000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) errors.push(message.text());
    });

    try {
      await page.setContent('<main id="root"></main>');
      for (const content of scripts) await page.addScriptTag({ content });
      assert.equal(await page.evaluate(() => antd.version), version);
      await page.addStyleTag({ content: dropdownCompletionCss });
      const options = getDropdownCompletionOptions(profile);
      await page.addScriptTag({ content: `(${mountFixture})(${JSON.stringify(options)});` });
      cases[profile] = await observeDropdownCompletion(page, profile);
      assert.deepEqual(errors, [], profile);
    }
    finally {
      await page.close();
    }
  }
  return cases;
}

const [output, ...selected] = process.argv.slice(2);
assert.ok(output, 'Pass the reference output path');
const profiles = selected.length ? selected : dropdownCompletionProfiles;
assert.ok(profiles.every(profile => dropdownCompletionProfiles.includes(profile)));
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const cases = await capture(browser, scripts, profiles);
  assert.deepEqual(await capture(browser, scripts, profiles), cases);
  const reference = { version, revision, archives, dayjs, viewport, locale, timeZone,
    browser: browser.version(), repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
