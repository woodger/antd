// Measures FloatButton motion with the pinned React packages in isolated documents.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  floatMotionProfiles, observeFloatMotionTheme
} from '../float-button/float-button-motion-theme-driver.ts';

const viewport = { width: 1000, height: 600 };

/** Mounts the public BackTop and both Group shapes with matching provider props. */
function mountFixture(settings) {
  const { createElement: h, useRef, useState } = React;
  const { ConfigProvider, FloatButton } = antd;

  /** Drives visibility and motion independently without remounting the provider. */
  function Fixture() {
    const scroller = useRef(null);
    const target = React.useCallback(() => scroller.current, []);
    const [open, setOpen] = useState(false);
    const [enabled, setEnabled] = useState(false);
    const theme = enabled
      ? { ...settings.theme, token: { ...settings.theme?.token, motion: true } }
      : settings.theme;

    /** Moves the scroll target above or below the threshold while toggling the groups. */
    function changeVisibility() {
      const next = !open;
      setOpen(next);
      scroller.current.scrollTop = next ? 200 : 0;
    }

    return h(React.Fragment, null,
      h('button', { id: 'motion-actions', onClick: changeVisibility }, 'Show or hide the actions'),
      h('button', { id: 'motion-enable', onClick: () => setEnabled(true) }, 'Enable motion'),
      h('div', { ref: scroller, style: { height: 100, overflow: 'auto' } },
        h('div', { style: { height: 900 } }, 'Scroll target')),
      h(ConfigProvider, { prefixCls: settings.prefixCls, theme },
        h(FloatButton.Group, { open, trigger: 'hover', 'aria-label': 'Circle actions',
          classNames: { list: 'motion-circle-list' }, styles: { list: settings.listStyle } },
        h(FloatButton, { 'aria-label': 'Circle action' })),
        h(FloatButton.Group, { open, shape: 'square', trigger: 'hover', 'aria-label': 'Square actions',
          classNames: { list: 'motion-square-list' } }, h(FloatButton, { 'aria-label': 'Square action' })),
        h(FloatButton.BackTop, { 'aria-label': 'Back to top', className: 'motion-back-top',
          target, visibilityHeight: 50 })));
  }

  ReactDOM.flushSync(() => ReactDOM.createRoot(document.querySelector('#root')).render(h(Fixture)));
  return antd.version;
}

/** Records the duration of each enter and leave, including theme changes after mount. */
async function capture(browser, scripts) {
  const { locale, timeZone: timezoneId } = antDesignReactReference;
  const cases = {};
  for (const [profile, settings] of Object.entries(floatMotionProfiles)) {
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
      assert.equal(await page.evaluate(mountFixture, settings), antDesignReactReference.version);
      cases[profile] = await observeFloatMotionTheme(page, profile);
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
