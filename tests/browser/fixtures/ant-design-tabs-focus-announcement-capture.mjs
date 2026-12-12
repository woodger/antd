// Records focused headers and their live announcements from the official React bundle.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import { observeTabsFocus, tabsFocusProfiles } from '../tabs/tabs-focus-announcement-driver.ts';

const viewport = { width: 1090, height: 690 };
const { version, locale, timeZone } = antDesignReactReference;

/** Mounts the same tabs, external controls, and callback journal as the package fixture. */
function mount(profile) {
  const { createElement: h, useState } = React;
  const { ConfigProvider, Tabs } = antd;
  const entries = Array.from({ length: 5 }, (_, index) => ({
    key: `t${index}`,
    label: `Section ${index}`,
    children: `Panel ${index}`,
    disabled: Boolean(profile.disabled && index % 2)
  }));
  const theme = { token: { motion: false } };

  /** Keeps selection uncontrolled and applies only the edit actions accepted by the fixture. */
  function Fixture() {
    const [items, setItems] = useState(entries);
    const [events, setEvents] = useState([]);

    /** Appends public events in their delivery order. */
    function record(event) {
      setEvents(previous => [...previous, event]);
    }

    /** Records an edit before the owner removes the corresponding entry. */
    function edit(key, action) {
      record(['edit', action, key]);
      if (profile.edit === 'accept') setItems(previous => previous.filter(item => item.key !== key));
    }

    return h(ConfigProvider, { theme, direction: profile.direction },
      h('div', { style: { width: '620px', margin: '64px 48px' } },
        h('button', { id: 'focus-study-before', type: 'button' }, 'Before tabs'),
        h(Tabs, {
          id: 'focus-study', items, animated: false, hideAdd: Boolean(profile.edit),
          defaultActiveKey: 't0', tabPlacement: profile.placement,
          type: profile.edit ? 'editable-card' : 'line',
          onTabClick: (key, event) => record([
            'tab', key, event.nativeEvent instanceof KeyboardEvent ? 'keyboard' : 'mouse'
          ]),
          onChange: key => record(['change', key]), onEdit: edit
        }),
        h('button', { id: 'focus-study-after', type: 'button' }, 'After tabs'),
        h('output', { id: 'focus-study-events', hidden: true }, JSON.stringify(events))));
  }

  const root = ReactDOM.createRoot(document.getElementById('root'));
  ReactDOM.flushSync(() => root.render(h(Fixture)));
  return antd.version;
}

/** Starts each profile on a fresh page so that input modality cannot leak between cases. */
async function capture(browser, scripts) {
  const cases = {};
  for (const profile of tabsFocusProfiles) {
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
      cases[profile.id] = await observeTabsFocus(page, profile);
      assert.deepEqual(errors, [], profile.id);
    }
    finally {
      await page.close();
    }
  }
  return cases;
}

const [output] = process.argv.slice(2);
assert.ok(output, 'Pass a Tabs focus announcement output path');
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
