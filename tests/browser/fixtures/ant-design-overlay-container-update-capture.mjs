// Records how trigger-based overlays revisit their container after a content prop changes.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';

const viewport = { width: 1100, height: 760 };

/** Mounts one overlay with a stable lookup function and independently replaceable content. */
async function mount(page, scripts, family, mode) {
  await page.setContent(`<!doctype html><main style="margin:100px"></main>
    <div id="overlay-site-one" data-popup-site data-popup-target></div>
    <div id="overlay-site-two" data-popup-site></div>`);
  for (const content of scripts) await page.addScriptTag({ content });

  const version = await page.evaluate(({ family, mode }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useState } = React;
    const theme = { token: { motion: false } };
    const trigger = ['click'];
    const classNames = { root: 'overlay-container-update-surface' };
    const draft = h('input', { 'aria-label': 'Popup draft', defaultValue: 'Initial draft' });

    /** Queries the current destination for the actual trigger supplied by rc-trigger. */
    function lookup(anchor) {
      if (anchor?.id !== 'popup-trigger') throw new Error('Unexpected overlay container trigger');
      return anchor.ownerDocument.querySelector('[data-popup-target]') ?? anchor.ownerDocument.body;
    }

    const containerProps = mode === 'local' ? { getPopupContainer: lookup }
      : mode === 'alias' ? { getTooltipContainer: lookup } : {};
    const provider = mode === 'provider' ? lookup : undefined;

    /** Replaces a public content prop without replacing the trigger or lookup function. */
    function Fixture() {
      const [open, setOpen] = useState(false);
      const [message, setMessage] = useState('Initial message');
      const props = { open, onOpenChange: setOpen, trigger, classNames, ...containerProps };
      const anchor = h('button', { id: 'popup-trigger', type: 'button' }, 'Open overlay');
      const label = h('span', { 'data-popup-message': '' }, message);
      let overlay;
      if (family === 'tooltip') {
        overlay = h(antd.Tooltip, { ...props, title: label }, anchor);
      }
      else if (family === 'popover') {
        overlay = h(antd.Popover, { ...props, title: label, content: draft }, anchor);
      }
      else if (family === 'popconfirm') {
        overlay = h(antd.Popconfirm, { ...props, title: label, description: draft }, anchor);
      }
      else {
        overlay = h(antd.Dropdown, { ...props, menu: { items: [{ key: 'one', label }] } }, anchor);
      }

      return h(antd.ConfigProvider, { theme, getPopupContainer: provider },
        h('button', { id: 'same-popup', onClick: () => setMessage('Updated message') }, 'Update overlay'),
        h('button', { id: 'move-popup', onClick: () => setMessage('Moved message') }, 'Move overlay'),
        overlay);
    }

    ReactDOM.flushSync(() => ReactDOM.createRoot(document.querySelector('main')).render(h(Fixture)));
    return antd.version;
  }, { family, mode });
  assert.equal(version, antDesignReactReference.version);
}

/** Records the panel's resolved host, edited content and identity after the portal commits. */
async function observe(page, panel, original) {
  await page.evaluate(() => new Promise(resolve =>
    requestAnimationFrame(() => requestAnimationFrame(resolve))));
  return panel.evaluate((node, previous) => {
    const draft = node.querySelector('input');
    return {
      target: node.closest('[data-popup-site]')?.id,
      message: node.querySelector('[data-popup-message]')?.textContent,
      samePanel: node === previous,
      draft: draft ? {
        value: draft.value,
        focused: draft === document.activeElement,
        selection: [draft.selectionStart, draft.selectionEnd]
      } : null
    };
  }, original);
}

/** Measures a same-target prop update and the next update after the DOM target changes. */
async function capture(browser, scripts, family, mode) {
  const page = await browser.newPage({
    viewport,
    locale: antDesignReactReference.locale,
    timezoneId: antDesignReactReference.timeZone,
    reducedMotion: 'reduce'
  });
  const diagnostics = [];
  page.on('pageerror', error => diagnostics.push(error.message));
  page.on('console', message => {
    if (['error', 'warning'].includes(message.type())) diagnostics.push(message.text());
  });
  try {
    await mount(page, scripts, family, mode);
    await page.locator('#popup-trigger').click();
    const panel = page.locator('.overlay-container-update-surface');
    await panel.waitFor();
    const original = await panel.elementHandle();
    if (family === 'popover' || family === 'popconfirm') {
      const draft = page.getByRole('textbox', { name: 'Popup draft', exact: true });
      await draft.fill('Retained draft');
      await draft.evaluate(input => input.setSelectionRange(2, 7));
    }
    const initial = await observe(page, panel, original);

    await page.locator('#same-popup').evaluate(button => button.click());
    const sameTarget = await observe(page, panel, original);

    await page.evaluate(() => {
      document.getElementById('overlay-site-one').removeAttribute('data-popup-target');
      document.getElementById('overlay-site-two').setAttribute('data-popup-target', '');
    });
    const beforeUpdate = await observe(page, panel, original);

    await page.locator('#move-popup').evaluate(button => button.click());
    const moved = await observe(page, panel, original);
    return { family, mode, initial, sameTarget, beforeUpdate, moved, diagnostics };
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
  for (const family of ['tooltip', 'popover', 'popconfirm', 'dropdown']) {
    const modes = family === 'dropdown' ? ['local', 'provider'] : ['local', 'alias', 'provider'];
    for (const mode of modes) {
      const sample = await capture(browser, scripts, family, mode);
      assert.deepEqual(await capture(browser, scripts, family, mode), sample);
      assert.deepEqual(sample.diagnostics, []);
      cases.push(sample);
    }
  }
  const reference = { ...antDesignReactReference, browser: browser.version(), viewport, repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
