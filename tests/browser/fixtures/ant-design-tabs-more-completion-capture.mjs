// Captures Tabs More lifecycle and focus requests from the verified React UMD.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  getTabsMoreCompletionOptions, observeTabsMoreCompletion, tabsMoreCompletionCss,
  tabsMoreCompletionProfiles, tabsMoreCompletionViewport
} from '../tabs/tabs-more-completion-driver.ts';

const { version, revision, archives, dayjs, locale, timeZone } = antDesignReactReference;
const viewport = tabsMoreCompletionViewport;

/** Mounts a real overflowing Tabs header with a stable outside focus target. */
function mountFixture(options) {
  const { createElement: h, useState } = React;
  const { ConfigProvider, Tabs } = antd;
  const items = Array.from({ length: 10 }, (_, index) => ({
    key: String(index), label: 'Tab title ' + index
  }));

  /** Keeps the event journal and the controls after Tabs is removed. */
  function Owner() {
    const [open, setOpen] = useState(options.initiallyOpen);
    const [initialTriggerOpen, setInitialTriggerOpen] = useState(options.initialTriggerOpen);
    const [replacement, setReplacement] = useState(false);
    const [released, setReleased] = useState(false);
    const [mounted, setMounted] = useState(true);
    const [events, setEvents] = useState([]);

    /** Samples the body synchronously while notification code can still read it. */
    function record(event, next) {
      const body = document.getElementById('tabs-more-completion-body');
      const entry = {
        event, listener: replacement ? 'replacement' : 'initial', open: next,
        mounted: Boolean(body?.isConnected), painted: body?.checkVisibility() ?? false
      };
      setEvents(previous => [...previous, entry]);
    }

    const more = {
      icon: 'More options',
      trigger: options.focus ? ['focus'] : ['click'],
      hideAction: options.openOnly ? [] : undefined,
      focusDelay: options.focusDelay,
      blurDelay: options.blurDelay,
      forceRender: options.force,
      autoDestroy: options.destroy,
      transitionName: options.animated ? 'tabs-more-completion' : '',
      defaultPopupVisible: initialTriggerOpen,
      afterOpenChange: next => record('after', next),
      popupRender: () => h('button', { id: 'tabs-more-completion-body', type: 'button' }, 'Popup')
    };

    if (options.control !== 'internal') {
      more.visible = options.control === 'trigger' || released ? undefined : open;
      more.onVisibleChange = next => {
        record('request', next);
        if (options.accept && options.control === 'controlled' && !released) setOpen(next);
      };
    }

    const controls = {
      open: () => setOpen(true), close: () => setOpen(false), replace: () => setReplacement(true),
      release: () => setReleased(true), 'default-off': () => setInitialTriggerOpen(false),
      unmount: () => setMounted(false)
    };
    return h(ConfigProvider, { theme: { token: { motion: options.animated } } },
      h('div', null, ...Object.entries(controls).map(([id, onClick]) =>
        h('button', { key: id, type: 'button', id: 'tabs-more-completion-' + id, onClick }, id)),
      h('input', { id: 'tabs-more-completion-outside', 'aria-label': 'Outside' })),
      mounted && h(Tabs, {
        id: 'tabs-more-completion-tabs', items, more,
        style: { width: 270, margin: '120px 100px' },
        classNames: { popup: { root: 'tabs-more-completion-popup' } }
      }),
      h('output', { id: 'tabs-more-completion-events', hidden: true }, JSON.stringify(events))
    );
  }

  const root = ReactDOM.createRoot(document.getElementById('root'));
  ReactDOM.flushSync(() => root.render(h(Owner)));
}

/** Repeats each profile in a fresh browser page with the original bundle and CSS. */
async function capture(browser, scripts, profiles) {
  const cases = {};
  for (const profile of profiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId: timeZone });
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', entry => {
      if (['warning', 'error'].includes(entry.type())) errors.push(entry.text());
    });
    try {
      await page.setContent('<main id="root"></main>');
      for (const content of scripts) await page.addScriptTag({ content });
      assert.equal(await page.evaluate(() => antd.version), version);
      await page.addStyleTag({ content: tabsMoreCompletionCss });
      const options = getTabsMoreCompletionOptions(profile);
      await page.addScriptTag({ content: `(${mountFixture})(${JSON.stringify(options)});` });
      cases[profile] = await observeTabsMoreCompletion(page, profile);
      assert.deepEqual(errors, [], profile);
    }
    catch (error) {
      throw new Error(`Could not capture ${profile}`, { cause: error });
    }
    finally {
      await page.close();
    }
  }
  return cases;
}

const [path, ...selected] = process.argv.slice(2);
assert.ok(path, 'Pass the comparison output path');
const profiles = selected.length ? selected : tabsMoreCompletionProfiles;
assert.ok(profiles.every(profile => tabsMoreCompletionProfiles.includes(profile)));
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const cases = await capture(browser, scripts, profiles);
  assert.deepEqual(await capture(browser, scripts, profiles), cases);
  const reference = {
    version, revision, archives, dayjs, viewport, locale, timeZone, browser: browser.version(), repeat: 2
  };
  writeFileSync(path, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
