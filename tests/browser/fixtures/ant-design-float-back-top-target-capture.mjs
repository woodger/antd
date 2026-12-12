// Measures the BackTop target callback and scroll lifecycle using the pinned React source.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  createBackTopTargetProbe, observeBackTopTarget
} from '../float-button/float-back-top-target-driver.ts';

const viewport = { width: 1000, height: 640 };

/** Mounts a BackTop with a stable target getter and controls for changing its subscription. */
function mountFixture(probe) {
  const { createElement: h, useState } = React;
  const { ConfigProvider, FloatButton } = antd;
  const { target, onClick } = probe();
  const theme = { token: { motion: false } };

  /** Keeps the two scroll areas mounted while the threshold and component lifetime change. */
  function Fixture() {
    const [visibilityHeight, setVisibilityHeight] = useState(100);
    const [mounted, setMounted] = useState(true);
    return h(React.Fragment, null,
      h('button', { id: 'back-target-rebind', 'data-target': 'a', onClick: () => setVisibilityHeight(20) },
        'Rebind the scroll observer'),
      h('button', { id: 'back-target-remove', onClick: () => setMounted(false) }, 'Remove BackTop'),
      h('output', { id: 'back-target-log', hidden: true }, '[]'),
      ...['a', 'b'].map(id => h('div', { key: id, id: `back-target-${id}`,
        style: { height: 100, overflow: 'auto' } }, h('div', { style: { height: 900 } },
        `Scroll area ${id}`))),
      h(ConfigProvider, { theme }, mounted ? h(FloatButton.BackTop, {
        id: 'back-target-button', 'aria-label': 'Back to top',
        target, visibilityHeight, onClick, duration: 0, showProgress: true
      }) : null));
  }

  ReactDOM.flushSync(() => ReactDOM.createRoot(document.querySelector('#root')).render(h(Fixture)));
}

/** Captures one public callback trace in a clean document. */
async function capture(browser, scripts) {
  const { locale, timeZone: timezoneId } = antDesignReactReference;
  const page = await browser.newPage({ viewport, locale, timezoneId, reducedMotion: 'reduce' });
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
    await page.addScriptTag({ content: `'use strict'; (${mountFixture})(${createBackTopTargetProbe});` });
    const result = await observeBackTopTarget(page);
    assert.deepEqual(messages, []);
    return result;
  }
  finally {
    await page.close();
  }
}

const output = process.argv[2];
assert.ok(output, 'Pass the reference output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const result = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), result);

  const reference = { ...antDesignReactReference, viewport, browser: browser.version(), repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, result }, null, 2) + '\n');
}
finally {
  await browser.close();
}
