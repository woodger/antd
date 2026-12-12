// Records the published palette's container, identity and editor on color and host updates.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import {
  antDesignReactReference, loadAntDesignReactScripts
} from './ant-design-react-source.mjs';

const viewport = { width: 1100, height: 760 };
const profiles = ['same', 'existing', 'added', 'replaced', 'preset', 'opening', 'closed'];
const css = { popup: '.ant-color-picker.ant-popover', draft: '[aria-label="Palette draft"]' };

/** Mounts a ColorPicker with a stable getter, a preset and an uncontrolled panel field. */
async function mount(page, scripts, mode, profile) {
  await page.setContent('<!doctype html><main></main><output id="palette-source-events"></output>');
  for (const content of scripts) await page.addScriptTag({ content });

  const version = await page.evaluate(({ mode, profile }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useState } = React;
    const theme = { token: { motion: false } };
    const presets = [{ label: 'Palette', colors: ['#d84212'], defaultOpen: true }];
    const lateHost = ['added', 'replaced', 'opening'].includes(profile);
    const events = [];
    window.paletteLookedUp = false;

    /** Captures lookup without changing owner state during portal rendering. */
    function lookup(trigger) {
      window.paletteLookedUp = true;
      const doc = trigger.ownerDocument;
      const mounted = doc.querySelector('[data-palette-target="mounted"]');
      return mounted ?? doc.querySelector('[data-palette-target]') ?? doc.body;
    }

    /** Publishes exactly the color the callback received, in display notation. */
    function record(event, color) {
      events.push(`${event}:${color.toHexString().toUpperCase()}`);
      document.getElementById('palette-source-events').textContent = JSON.stringify(events);
    }

    /** Keeps the same draft React element type across color updates. */
    function panelRender(panel) {
      return h(React.Fragment, null,
        h('input', { 'aria-label': 'Palette draft', defaultValue: 'Initial draft' }),
        panel
      );
    }

    /** Creates the late host, retires the old host, or changes just the controlled color. */
    function Fixture() {
      const [updated, setUpdated] = useState(false);
      const [open, setOpen] = useState(profile !== 'opening');
      const local = mode === 'local' ? { getPopupContainer: lookup } : {};
      const value = profile === 'preset' ? undefined : updated ? '#d84212' : '#1358ad';
      const first = { id: 'palette-host-one', 'data-palette-host': '', 'data-palette-target': '' };
      const marker = lateHost ? { 'data-palette-target': 'mounted' } : {};
      const second = { id: 'palette-host-two', 'data-palette-host': '', ...marker };

      return h(antd.ConfigProvider, {
        theme, getPopupContainer: mode === 'provider' ? lookup : undefined
      },
      (profile !== 'replaced' || !updated) && h('div', first),
      h('div', { style: { margin: 120 } },
        h('button', { id: 'palette-update', onClick: () => {
          setUpdated(true);
          if (profile !== 'closed') setOpen(true);
        } }, 'Update color'),
        profile === 'closed' && h('button', {
          id: 'palette-close', onClick: () => setOpen(false)
        }, 'Close palette'),
        profile === 'closed' && h('button', {
          id: 'palette-reopen', onClick: () => setOpen(true)
        }, 'Reopen palette'),
        h(antd.ColorPicker, {
          ...local, open, value, presets, panelRender, showText: true, defaultValue: '#1358ad',
          onChange: color => record('change', color),
          onChangeComplete: color => record('complete', color),
          onOpenChange: setOpen
        })
      ),
      (!lateHost || updated) && h('div', second));
    }

    const root = ReactDOM.createRoot(document.querySelector('main'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, { mode, profile });
  assert.equal(version, antDesignReactReference.version);
}

/** Waits for the initial portal commit and the alignment effects of its owner. */
async function settle(page, frames = 5) {
  await page.evaluate(async count => {
    for (let frame = 0; frame < count; frame++) await new Promise(requestAnimationFrame);
  }, frames);
}

/** Records the interactive DOM and editor state, with no normalization of replacements. */
async function snapshot(page, original) {
  return page.evaluate(({ css, original }) => {
    const popup = document.querySelector(css.popup);
    const draft = popup.querySelector(css.draft);

    return {
      target: popup.closest('[data-palette-host]')?.id,
      samePanel: popup === original?.panel,
      draft: {
        same: draft === original?.draft,
        value: draft.value,
        selection: [draft.selectionStart, draft.selectionEnd],
        focused: draft === draft.ownerDocument.activeElement
      },
      color: document.querySelector('.ant-color-picker-trigger-text').textContent
    };
  }, { css, original });
}

/** Exercises a callback refresh against existing, new, and replaced DOM hosts. */
async function capture(browser, scripts, mode, profile) {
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
    await mount(page, scripts, mode, profile);
    const panel = page.locator(css.popup).filter({ visible: true });
    const draft = panel.locator(css.draft);
    let initial = null;
    let beforeUpdate = null;
    let original = null;
    if (profile === 'opening') {
      await settle(page);
      assert.equal(await panel.count(), 0);
      assert.equal(await page.evaluate(() => window.paletteLookedUp), false);
    }
    else {
      await panel.waitFor();
      await settle(page, 8);
      await draft.fill('Edited palette');
      await draft.evaluate(node => node.setSelectionRange(1, 5));
      original = { panel: await panel.elementHandle(), draft: await draft.elementHandle() };
      initial = await snapshot(page, original);

      if (profile === 'closed') {
        await page.locator('#palette-close').evaluate(node => node.click());
        await panel.waitFor({ state: 'hidden' });
      }
      if (['existing', 'preset', 'closed'].includes(profile)) await page.evaluate(() => {
        document.getElementById('palette-host-one').removeAttribute('data-palette-target');
        document.getElementById('palette-host-two').setAttribute('data-palette-target', '');
      });
      await settle(page);
      beforeUpdate = await snapshot(page, original);
    }

    const action = profile === 'preset'
      ? panel.locator('.ant-color-picker-presets-color') : page.locator('#palette-update');
    await action.evaluate(node => node.click());
    let closedPayload;
    if (profile === 'closed') {
      await settle(page);
      closedPayload = await page.locator(css.draft).count();
      await page.locator('#palette-reopen').evaluate(node => node.click());
    }

    await panel.waitFor();
    await settle(page);
    const updated = await snapshot(page, original);
    const events = await page.locator('#palette-source-events').textContent();
    assert.deepEqual(diagnostics, []);
    return {
      mode, profile, initial, beforeUpdate, updated, closedPayload, events: JSON.parse(events || '[]')
    };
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
  for (const mode of ['local', 'provider']) {
    for (const profile of profiles) {
      const sample = await capture(browser, scripts, mode, profile);
      assert.deepEqual(await capture(browser, scripts, mode, profile), sample);
      cases.push(sample);
    }
  }
  const reference = { ...antDesignReactReference, browser: browser.version(), viewport, repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
