// Captures More confirmation and popup click callbacks in the published React release.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  observeTabsMoreConfirmation, tabsMoreConfirmationProfiles
} from '../tabs/tabs-more-confirmation-driver.ts';

const viewport = { width: 1090, height: 690 };
const { version, locale, timeZone } = antDesignReactReference;

/** Mounts the public component with the same More button, wrapped menu, and callback journal. */
function mount(profile) {
  const { createElement: h, useState } = React;
  const { ConfigProvider, Tabs } = antd;
  const items = Array.from({ length: 8 }, (_, index) => ({
    key: `t${index}`, label: `Section ${index}`, children: `Panel ${index}`
  }));
  const theme = { token: { motion: false } };
  const styles = { item: { width: '100px' } };

  /** Classifies the DOM target independently of React's event wrapper. */
  function targetName(target) {
    if (!(target instanceof Element)) return '';
    if (target.closest('.ant-tabs-nav-more')) return 'more';
    if (target.closest('[role="option"]')) return 'option';
    if (target.closest('#more-confirmation-owned')) return 'owned';
    return '';
  }

  /** Keeps the same initial tab while observing attempted selection and follow-up clicks. */
  function Fixture() {
    const [activeKey, setActiveKey] = useState('t0');
    const [events, setEvents] = useState([]);

    /** Appends entries in the order users of the component receive them. */
    function record(event) {
      setEvents(previous => [...previous, event]);
    }

    /** Confirms whether the More button dispatches anything through the popup content. */
    function wrap(menu) {
      return h('div', { role: 'presentation',
        onClick: event => record(['wrapper', targetName(event.target)]) },
      menu, h('button', {
        id: 'more-confirmation-owned', type: 'button', onClick: () => record(['owned'])
      }, 'Owned action'));
    }

    /** Keeps a popup mounted without any option DOM. */
    function replace() {
      return h('p', { id: 'more-confirmation-replacement' }, 'Custom panel');
    }

    /** Records the real confirmation source and any independently dispatched content click. */
    function select(key, event) {
      record(['tab', key, event.nativeEvent instanceof MouseEvent ? 'mouse' : 'keyboard',
        targetName(event.target)]);
      if (profile.ownerClick) document.getElementById('more-confirmation-owned')?.click();
      if (profile.cancel) event.preventDefault();
    }

    /** Lets a profile accept a controlled selection while observing all change requests. */
    function change(key) {
      record(['change', key]);
      if (profile.accept) setActiveKey(key);
    }

    const more = {
      icon: 'More',
      trigger: profile.trigger ? ['click'] : undefined,
      popupRender: profile.content === 'wrap' ? wrap : profile.content === 'replace'
        ? replace : undefined,
      onClick: event => record(['trigger', targetName(event.target), event.detail]),
      onOverlayClick: event => record(['overlay', targetName(event.target)])
    };
    return h(ConfigProvider, { theme },
      h('div', { style: { width: '320px', margin: '72px 48px' } }, h(Tabs, {
        id: 'more-confirmation-tabs', items, styles, more, activeKey, tabBarGutter: 8,
        animated: false, onTabClick: select, onChange: change
      })),
      h('output', { id: 'more-confirmation-events', hidden: true }, JSON.stringify(events)));
  }

  const root = ReactDOM.createRoot(document.getElementById('root'));
  ReactDOM.flushSync(() => root.render(h(Fixture)));
  return antd.version;
}

/** Uses a fresh page for every More session to isolate focus and key history. */
async function capture(browser, scripts) {
  const cases = {};
  for (const profile of tabsMoreConfirmationProfiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId: timeZone });
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) errors.push(message.text());
    });

    try {
      await page.setContent('<!doctype html><body style="margin:0"><div id="root"></div></body>');
      for (const script of scripts) await page.addScriptTag({ content: script });
      assert.equal(await page.evaluate(mount, profile), version);
      cases[profile.id] = await observeTabsMoreConfirmation(page, profile);
      assert.deepEqual(errors, [], profile.id);
    }
    finally {
      await page.close();
    }
  }
  return cases;
}

const [output] = process.argv.slice(2);
assert.ok(output, 'Pass a Tabs More confirmation output path');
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
