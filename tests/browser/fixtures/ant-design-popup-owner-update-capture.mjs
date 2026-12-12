// Records submenu and suggestion portal targets when their owner changes the visible items.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import {
  antDesignReactReference, loadAntDesignReactScripts
} from './ant-design-react-source.mjs';

const viewport = { width: 1100, height: 760 };

/** Mounts an owner with a fixed getter and stable item keys. */
async function mount(page, scripts, family, mode) {
  await page.setContent(`<!doctype html>
    <div id="popup-owner-first" data-popup-owner-site data-popup-owner-target></div>
    <div id="popup-owner-second" data-popup-owner-site></div>
    <main style="margin:100px"></main>`);
  for (const content of scripts) await page.addScriptTag({ content });

  const version = await page.evaluate(({ family, mode }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useState } = React;
    const theme = { token: { motion: false } };
    const openKeys = ['branch'];

    /** Reads the target from the trigger's document on each lookup. */
    function lookup(trigger) {
      const doc = trigger.ownerDocument;
      return doc.querySelector('[data-popup-owner-target]') ?? doc.body;
    }

    /** Updates the text of one item while keeping the trigger and getter. */
    function Fixture() {
      const [label, setLabel] = useState('Initial item');
      const local = mode === 'local' ? { getPopupContainer: lookup } : {};
      const owner = family === 'Menu'
        ? h(antd.Menu, {
          ...local, mode: 'vertical', openKeys,
          items: [{ key: 'branch', label: 'Branch', children: [{ key: 'leaf', label }] }]
        })
        : h(antd.Mentions, { ...local, options: [{ value: 'alpha', label }] });

      return h(antd.ConfigProvider, {
        theme, getPopupContainer: mode === 'provider' ? lookup : undefined
      },
      h('button', {
        id: 'update-popup-items', onClick: () => setLabel('Updated item')
      }, 'Update items'),
      h('button', { id: 'move-popup-items', onClick: () => setLabel('Moved item') }, 'Move items'),
      owner);
    }

    const root = ReactDOM.createRoot(document.querySelector('main'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, { family, mode });
  assert.equal(version, antDesignReactReference.version);
}

/** Records the destination and surface identity after portal and motion effects settle. */
async function observe(page, panel, original, label, frames = 2) {
  await panel.getByText(label, { exact: true }).waitFor();
  await page.evaluate(async frames => {
    for (let frame = 0; frame < frames; frame++) await new Promise(requestAnimationFrame);
  }, frames);
  const placement = await panel.evaluate((node, previous) => ({
    target: node.closest('[data-popup-owner-site]')?.id, samePanel: node === previous
  }), original);
  return { ...placement, label };
}

/** Records the editor state across a suggestion portal replacement and selection. */
async function observeEditor(page, editor, original) {
  const moved = await editor.evaluate((node, previous) => ({
    sameEditor: node === previous,
    value: node.value,
    caret: [node.selectionStart, node.selectionEnd],
    focused: node.ownerDocument.activeElement === node
  }), original);
  await page.keyboard.press('Enter');
  const selected = await editor.inputValue();
  return { ...moved, selected };
}

/** Compares same-target updates with an update after the DOM marker moves. */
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
    const editor = page.locator('textarea');
    const editing = family === 'Mentions';
    if (editing) await editor.pressSequentially('@a');
    const originalEditor = editing ? await editor.elementHandle() : undefined;
    const selector = editing ? '.ant-mentions-dropdown' : '.ant-menu-submenu-popup';
    const panel = page.locator(selector).filter({ visible: true });
    const original = await panel.elementHandle();
    const initial = await observe(page, panel, original, 'Initial item', 8);

    await page.locator('#update-popup-items').evaluate(button => button.click());
    const sameTarget = await observe(page, panel, original, 'Updated item');

    await page.evaluate(() => {
      document.getElementById('popup-owner-first').removeAttribute('data-popup-owner-target');
      document.getElementById('popup-owner-second').setAttribute('data-popup-owner-target', '');
    });
    const beforeUpdate = await observe(page, panel, original, 'Updated item');

    await page.locator('#move-popup-items').evaluate(button => button.click());
    const moved = await observe(page, panel, original, 'Moved item');
    const editorState = editing ? await observeEditor(page, editor, originalEditor) : undefined;
    assert.deepEqual(diagnostics, []);
    return { family, mode, initial, sameTarget, beforeUpdate, moved, editor: editorState };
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
  for (const [family, mode] of [['Menu', 'local'], ['Menu', 'provider'], ['Mentions', 'local']]) {
    const sample = await capture(browser, scripts, family, mode);
    assert.deepEqual(await capture(browser, scripts, family, mode), sample);
    cases.push(sample);
  }
  const reference = { ...antDesignReactReference, browser: browser.version(), viewport, repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
