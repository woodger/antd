// Records popup destinations when the owner updates options while a choice panel is open.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import {
  antDesignReactReference, loadAntDesignReactScripts
} from './ant-design-react-source.mjs';

const viewport = { width: 1100, height: 760 };
const families = ['Select', 'AutoComplete', 'TreeSelect', 'Cascader'];

/** Mounts a choice with one stable option key and a getter that consults the current DOM. */
async function mount(page, scripts, family, mode) {
  await page.setContent(`<!doctype html><main style="margin:100px"></main>
    <div id="choice-site-one" data-choice-site data-choice-target></div>
    <div id="choice-site-two" data-choice-site></div>`);
  for (const content of scripts) await page.addScriptTag({ content });

  const version = await page.evaluate(({ family, mode }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useState } = React;
    const Control = antd[family];
    const theme = { token: { motion: false } };
    const classNames = { popup: { root: 'choice-container-update-panel' } };

    /** Reads the marker relative to the actual trigger's document. */
    function lookup(anchor) {
      return anchor.ownerDocument.querySelector('[data-choice-target]') ?? anchor.ownerDocument.body;
    }

    /** Changes only the choice data while the same popup is open. */
    function Fixture() {
      const [label, setLabel] = useState('Initial option');
      const options = [{ value: 'one', key: 'one', label, title: label }];
      const data = family === 'TreeSelect' ? { treeData: options } : { options };
      return h(antd.ConfigProvider, {
        theme,
        getPopupContainer: mode === 'provider' ? lookup : undefined
      },
      h('button', { id: 'same-choice', onClick: () => setLabel('Updated option') }, 'Update options'),
      h('button', { id: 'move-choice', onClick: () => setLabel('Moved option') }, 'Move options'),
      h(Control, {
        ...data, open: true, classNames, style: { width: 180 },
        getPopupContainer: mode === 'local' ? lookup : undefined
      }));
    }

    ReactDOM.flushSync(() => ReactDOM.createRoot(document.querySelector('main')).render(h(Fixture)));
    return antd.version;
  }, { family, mode });
  assert.equal(version, antDesignReactReference.version);
}

/** Records the visible row and the popup's placement and identity after the commit. */
async function observe(page, panel, original, label) {
  await panel.getByText(label, { exact: true }).waitFor();
  await page.evaluate(() => new Promise(resolve =>
    requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const placement = await panel.evaluate((node, previous) => ({
    target: node.closest('[data-choice-site]')?.id, samePanel: node === previous
  }), original);
  return { ...placement, label };
}

/** Probes a retained panel followed by an update after the marker moves to a different host. */
async function capture(browser, scripts, family, mode) {
  const page = await browser.newPage({
    viewport,
    reducedMotion: 'reduce',
    locale: antDesignReactReference.locale,
    timezoneId: antDesignReactReference.timeZone
  });
  const diagnostics = [];
  page.on('pageerror', error => diagnostics.push(error.message));
  page.on('console', message => {
    if (['error', 'warning'].includes(message.type())) diagnostics.push(message.text());
  });
  try {
    await mount(page, scripts, family, mode);
    const panel = page.locator('.choice-container-update-panel');
    const original = await panel.elementHandle();
    const initial = await observe(page, panel, original, 'Initial option');

    await page.locator('#same-choice').evaluate(button => button.click());
    const sameTarget = await observe(page, panel, original, 'Updated option');

    await page.evaluate(() => {
      document.getElementById('choice-site-one').removeAttribute('data-choice-target');
      document.getElementById('choice-site-two').setAttribute('data-choice-target', '');
    });
    const beforeUpdate = await observe(page, panel, original, 'Updated option');

    await page.locator('#move-choice').evaluate(button => button.click());
    const moved = await observe(page, panel, original, 'Moved option');
    assert.deepEqual(diagnostics, []);
    return { family, mode, initial, sameTarget, beforeUpdate, moved };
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
  const cases = [];
  for (const family of families) {
    for (const mode of ['local', 'provider']) {
      const sample = await capture(browser, scripts, family, mode);
      assert.deepEqual(await capture(browser, scripts, family, mode), sample);
      cases.push(sample);
    }
  }
  const reference = { ...antDesignReactReference, browser: browser.version(), viewport, repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
