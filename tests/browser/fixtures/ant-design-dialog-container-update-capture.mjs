// Records container resolution when an open dialog receives new props.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';

const viewport = { width: 1100, height: 760 };
const modes = ['selector', 'local', 'provider'];

/** Mounts the pinned dialog with a stable container setting and independently editable title. */
async function mount(page, scripts, kind, mode) {
  await page.setContent(`<!doctype html><main></main>
    <div id="site-one" data-dialog-site data-dialog-target></div>
    <div id="site-two" data-dialog-site></div>`);
  for (const content of scripts) await page.addScriptTag({ content });

  const version = await page.evaluate(({ kind, mode }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useState } = React;
    const Dialog = kind === 'modal' ? antd.Modal : antd.Drawer;
    const calls = new Set();
    window.probe = { calls };

    /** Resolves a marker that can move without updating the original getter. */
    function lookup(...args) {
      calls.add(JSON.stringify([args.length, args[0] === document.body]));
      return document.querySelector('[data-dialog-target]') ?? document.body;
    }

    const getContainer = mode === 'selector' ? '[data-dialog-target]'
      : mode === 'local' ? lookup : undefined;
    const provider = mode === 'provider' ? lookup : undefined;

    /** Changes an authored prop while leaving the open state and container setting fixed. */
    function Fixture() {
      const [open, setOpen] = useState(false);
      const [title, setTitle] = useState('Initial panel');

      return h(antd.ConfigProvider, { theme: { token: { motion: false } }, getPopupContainer: provider },
        h('button', { id: 'open-panel', onClick: () => setOpen(true) }, 'Open panel'),
        h('button', { id: 'same-title', onClick: () => setTitle('Updated panel') }, 'Update title'),
        h('button', { id: 'move-title', onClick: () => setTitle('Moved panel') }, 'Move title'),
        h(Dialog, {
          open, title, getContainer, footer: null, onCancel: () => setOpen(false),
          onClose: () => setOpen(false)
        }, h('input', { 'data-dialog-draft': '', 'aria-label': 'Panel draft', defaultValue: 'Initial draft' }),
        h('button', { onClick: () => setOpen(false) }, 'Close panel')));
    }

    ReactDOM.flushSync(() => ReactDOM.createRoot(document.querySelector('main')).render(h(Fixture)));
    return antd.version;
  }, { kind, mode });
  assert.equal(version, antDesignReactReference.version);
}

/** Reads the rendered destination and whether the original input survived. */
async function observe(page) {
  await page.evaluate(() => new Promise(resolve =>
    requestAnimationFrame(() => requestAnimationFrame(resolve))));
  return page.evaluate(() => {
    const draft = document.querySelector('[data-dialog-draft]');
    return {
      target: draft.closest('[data-dialog-site]')?.id,
      value: draft.value,
      sameDraft: draft === window.probe.original,
      focused: draft === document.activeElement,
      selection: [draft.selectionStart, draft.selectionEnd]
    };
  });
}

/** Moves the DOM destination between prop updates while the same dialog stays open. */
async function capture(browser, scripts, kind, mode) {
  const page = await browser.newPage({
    viewport,
    reducedMotion: 'reduce',
    locale: antDesignReactReference.locale,
    timezoneId: antDesignReactReference.timeZone
  });
  const diagnostics = [];
  page.on('pageerror', error => diagnostics.push(error.message));
  page.on('console', message => {
    if (['error', 'warning'].includes(message.type())) diagnostics.push(message.text().split('\n')[0]);
  });
  try {
    await mount(page, scripts, kind, mode);
    await page.locator('#open-panel').click();
    const field = page.getByRole('textbox', { name: 'Panel draft', exact: true });
    await field.fill('Draft before move');
    await field.evaluate(input => {
      input.setSelectionRange(2, 7);
      window.probe.original = input;
    });
    const initial = await observe(page);

    await page.locator('#same-title').evaluate(button => button.click());
    await page.getByRole('dialog', { name: 'Updated panel', exact: true }).waitFor();
    const sameTarget = await observe(page);

    await page.evaluate(() => {
      document.getElementById('site-one').removeAttribute('data-dialog-target');
      document.getElementById('site-two').setAttribute('data-dialog-target', '');
    });
    const beforeUpdate = await observe(page);

    await page.locator('#move-title').evaluate(button => button.click());
    await page.getByRole('dialog', { name: 'Moved panel', exact: true }).waitFor();
    const moved = await observe(page);
    const calls = await page.evaluate(() => Array.from(window.probe.calls, call => JSON.parse(call)));
    return { kind, mode, initial, sameTarget, beforeUpdate, moved, calls, diagnostics };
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
  for (const kind of ['modal', 'drawer']) {
    for (const mode of modes) {
      const observed = await capture(browser, scripts, kind, mode);
      assert.deepEqual(await capture(browser, scripts, kind, mode), observed);
      cases.push(observed);
    }
  }
  const reference = { ...antDesignReactReference, browser: browser.version(), viewport, repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
