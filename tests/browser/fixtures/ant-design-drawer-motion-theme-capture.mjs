// Captures Drawer panel and mask transitions from the pinned Ant Design React UMD.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  drawerMotionTheme, drawerMotionThemeProfiles, observeDrawerMotionTheme
} from '../drawer/drawer-motion-theme-driver.ts';

const viewport = { width: 1000, height: 680 };

/** Drives visibility and theme updates through only public props on the same Drawer. */
function mountFixture({ themes, prefixCls }) {
  const { createElement: h, useState } = React;
  const { ConfigProvider, Drawer } = antd;

  /** Keeps the controls and the Drawer owner mounted between theme changes. */
  function Fixture() {
    const [motion, setMotion] = useState(false);
    const [open, setOpen] = useState(false);
    const [events, setEvents] = useState([]);
    return h(ConfigProvider, { prefixCls, theme: themes[Number(motion)] },
      h('button', { id: 'drawer-motion-show', onClick: () => setOpen(true) }, 'Show Drawer'),
      h('button', { id: 'drawer-motion-hide', onClick: () => setOpen(false) }, 'Hide Drawer'),
      h('button', { id: 'drawer-motion-toggle', onClick: () => setMotion(value => !value) }, 'Toggle motion'),
      h(Drawer, { open, destroyOnHidden: true, title: 'Motion drawer',
        classNames: { wrapper: 'drawer-motion-panel', mask: 'drawer-motion-mask' },
        afterOpenChange: visible => setEvents(events => [...events, visible]) },
      h('p', { id: 'drawer-motion-content' }, 'Drawer body')),
      h('output', { id: 'drawer-motion-callbacks', hidden: true }, JSON.stringify(events)));
  }

  ReactDOM.flushSync(() => ReactDOM.createRoot(document.querySelector('#root')).render(h(Fixture)));
}

/** Runs the transitions in a fresh document for each CSS namespace. */
async function capture(browser, scripts) {
  const { locale, timeZone: timezoneId } = antDesignReactReference;
  const cases = {};
  for (const profile of drawerMotionThemeProfiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId, reducedMotion: 'no-preference' });
    page.setDefaultTimeout(5000);
    const messages = [];
    page.on('pageerror', error => messages.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) messages.push(message.text());
    });
    try {
      await page.setContent('<div id="root"></div>');
      for (const content of scripts) await page.addScriptTag({ content });
      assert.equal(await page.evaluate(() => antd.version), antDesignReactReference.version);
      const themes = [false, true].map(motion => drawerMotionTheme(profile, motion));
      const prefixCls = profile === 'namespaced' ? 'studio' : undefined;
      await page.evaluate(mountFixture, { themes, prefixCls });
      cases[profile] = await observeDrawerMotionTheme(page);
      assert.deepEqual(messages, [], profile);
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
