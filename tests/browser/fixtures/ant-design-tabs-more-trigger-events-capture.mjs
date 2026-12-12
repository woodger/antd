// Records which native trigger events reach the More options in the official React release.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  observeTabsMoreTriggerEvents, tabsMoreTriggerEventProfiles
} from '../tabs/tabs-more-trigger-events-driver.ts';

const { version, revision, archives, dayjs, locale, timeZone } = antDesignReactReference;
const viewport = { width: 960, height: 700 };

/** Creates a controlled More owner with independently observable visibility and trigger handlers. */
function mountFixture(profile) {
  const { createElement: h, useState } = React;
  const { ConfigProvider, Tabs } = antd;
  const items = Array.from({ length: 10 }, (_, index) => ({
    key: String(index), label: 'Tab title ' + index
  }));

  /** Preserves the event journal when a request replaces the listener or removes Tabs. */
  function Owner() {
    const [visible, setVisible] = useState(false);
    const [mounted, setMounted] = useState(true);
    const [listener, setListener] = useState('first');
    const [events, setEvents] = useState([]);

    /** Keeps the order of updates made within the same dispatch. */
    function record(entry) {
      setEvents(entries => [...entries, entry]);
    }

    /** Captures the event while React still supplies its currentTarget. */
    function observe(kind, EventClass) {
      return event => {
        const button = event.currentTarget;
        record({
          event: kind, listener,
          button: button instanceof HTMLButtonElement && button.matches('.ant-tabs-nav-more'),
          connected: button.isConnected,
          target: event.target === button ? 'button' : event.target.id,
          prevented: event.defaultPrevented,
          native: event.nativeEvent instanceof EventClass
        });
      };
    }

    /** Replaces the rendered More configuration before an immediate visibility request returns. */
    function request(open) {
      record({ event: 'request', open });
      if (profile === 'events') return;
      ReactDOM.flushSync(() => {
        if (profile === 'replace') setListener('next');
        else setMounted(false);
      });
    }

    const more = {
      visible,
      trigger: profile === 'events' ? ['click', 'focus', 'contextMenu'] : ['click'],
      hideAction: profile === 'events' ? ['click', 'focus', 'contextMenu'] : ['click'],
      transitionName: '',
      icon: h('span', { style: { display: 'inline-flex', gap: 6 } },
        h('span', { id: 'more-events-primary' }, 'More'),
        h('span', { id: 'more-events-secondary' }, 'options')),
      popupRender: () => h('button', { id: 'more-events-panel', type: 'button' }, 'Popup action'),
      onVisibleChange: request,
      onOverlayClick: () => record({ event: 'overlay' }),
      onMouseEnter: observe('enter', MouseEvent),
      onMouseLeave: observe('leave', MouseEvent),
      onMouseDown: observe('down', MouseEvent),
      onClick: observe('click', MouseEvent),
      onContextMenu: observe('context', MouseEvent),
      onTouchStart: observe('touch', TouchEvent),
      onFocus: observe('focus', FocusEvent),
      onBlur: observe('blur', FocusEvent)
    };

    return h(ConfigProvider, { theme: { token: { motion: false } } },
      h('button', { id: 'more-events-open', type: 'button', onClick: () => setVisible(true) },
        'Open popup'),
      h('button', { id: 'more-events-outside', type: 'button' }, 'Outside'),
      mounted && h(Tabs, { id: 'more-events-tabs', items, more, style: { width: 270 } }),
      h('output', { id: 'more-events-output', hidden: true }, JSON.stringify(events))
    );
  }

  const root = ReactDOM.createRoot(document.getElementById('root'));
  ReactDOM.flushSync(() => root.render(h(Owner)));
}

/** Samples each profile in its own page of the integrity-checked UMD. */
async function capture(browser, scripts) {
  const cases = {};
  for (const profile of tabsMoreTriggerEventProfiles) {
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
      await page.addScriptTag({ content: `(${mountFixture})(${JSON.stringify(profile)});` });
      cases[profile] = await observeTabsMoreTriggerEvents(page, profile);
      assert.deepEqual(errors, [], profile);
    }
    finally {
      await page.close();
    }
  }

  return cases;
}

const [path] = process.argv.slice(2);
assert.ok(path, 'Pass the comparison output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const cases = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), cases);
  const reference = {
    version, revision, archives, dayjs, viewport, locale, timeZone, browser: browser.version(), repeat: 2
  };
  writeFileSync(path, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
