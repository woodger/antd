// Records the public owner and trigger events of FloatButton.Group from the pinned React build.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  floatGroupOwnerProfiles, observeFloatGroupOwner
} from '../float-button/float-group-owner-driver.ts';

const { version, locale, timeZone } = antDesignReactReference;
const viewport = { width: 980, height: 660 };

/** Mounts the source group under an owner that can take, release or remove control. */
async function mount(page, scripts, profile) {
  await page.setContent('<main id="mount"></main>');
  for (const content of scripts) await page.addScriptTag({ content });
  const actual = await page.evaluate(profile => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useState } = React;
    const { ConfigProvider, FloatButton } = antd;

    /** Controls the real group without sending an outside click when ownership changes. */
    function Fixture() {
      const [mode, setMode] = useState(profile === 'release-initial-open' ? 'opened' : 'local');
      const [replaced, replace] = useState(false);
      const [mounted, setMounted] = useState(true);
      const [events, setEvents] = useState([]);

      /** Keeps the callback trace available even after the action group unmounts. */
      function record(event) {
        setEvents(previous => [...previous, event]);
      }

      /** Forces the owner update before the initiating click callback can run. */
      function request(open) {
        record(`request:${open}`);
        if (profile === 'replace-handler' && !replaced) {
          ReactDOM.flushSync(() => replace(true));
        }
        else if (profile === 'remove-owner') {
          ReactDOM.flushSync(() => setMounted(false));
        }
      }

      return h(ConfigProvider, { theme: { token: { motion: false } } },
        h('select', {
          'aria-label': 'Floating visibility owner', value: mode,
          onChange: event => setMode(event.currentTarget.value)
        },
        h('option', { value: 'local' }, 'Local'),
        h('option', { value: 'closed' }, 'Force closed'),
        h('option', { value: 'opened' }, 'Force open')),
        h('button', { type: 'button' }, 'Outside floating control'),
        h('output', { id: 'float-owner-events', hidden: true }, JSON.stringify(events)),
        mounted && h(FloatButton.Group, {
          className: 'float-owner-audit', 'aria-label': 'Floating actions',
          trigger: profile === 'release-hover' ? 'hover' : 'click',
          open: mode === 'local' ? undefined : mode === 'opened',
          icon: '+', closeIcon: '−',
          onOpenChange: request,
          onClick: event => record(`trigger:${replaced ? 'new' : 'original'}:${event.currentTarget.isConnected}`)
        }, h(FloatButton, {
          'aria-label': 'Floating child', icon: 'Go',
          onClick: () => record('item')
        })));
    }

    const root = ReactDOM.createRoot(document.getElementById('mount'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, profile);
  assert.equal(actual, version);
}

/** Repeats each scenario with clean page state and browser diagnostics. */
async function capture(browser, scripts) {
  const profiles = {};
  for (const profile of floatGroupOwnerProfiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId: timeZone, reducedMotion: 'reduce' });
    page.setDefaultTimeout(6500);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) errors.push(message.text());
    });

    try {
      await mount(page, scripts, profile);
      profiles[profile] = await observeFloatGroupOwner(page, profile);
      assert.deepEqual(errors, []);
    }
    catch (error) {
      throw new Error(profile, { cause: error });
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
  const reference = { ...antDesignReactReference, viewport, browser: browser.version(), repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, profiles }, null, 2) + '\n');
}
finally {
  await browser.close();
}
