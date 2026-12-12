// Records the destinations of all three Tour layers and whether the panel retains its draft.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import {
  antDesignReactReference, loadAntDesignReactScripts
} from './ant-design-react-source.mjs';

const viewport = { width: 1100, height: 760 };
const profiles = [
  { id: 'same-target', action: 'getter', markers: [] },
  { id: 'changed-getter', action: 'getter', markers: ['layer', 'panel'] },
  { id: 'changed-step', action: 'step', markers: ['layer', 'panel'] },
  { id: 'panel-only', action: 'step', markers: ['panel'] },
  { id: 'layers-only', action: 'step', markers: ['layer'] },
  { id: 'late-host', action: 'step', markers: [] }
];
const rootWarning = 'Warning: trigger element and popup element should in same shadow root.';

/** Mounts the published Tour with a common draft and two independently addressed destinations. */
async function mount(page, scripts, profile) {
  await page.setContent('<!doctype html><main></main>');
  for (const content of scripts) await page.addScriptTag({ content });

  const version = await page.evaluate(profile => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useMemo, useState } = React;
    const theme = { token: { motion: false } };
    const draft = h('input', { 'aria-label': 'Tour draft', defaultValue: 'Initial draft' });
    const target = () => document.getElementById('tour-update-target');
    const steps = [
      { title: 'First step', description: draft, target },
      { title: 'Second step', description: draft, target }
    ];

    /** Resolves layers with and without a placeholder argument independently. */
    function lookup(placeholder) {
      const doc = placeholder?.ownerDocument ?? document;
      const marker = placeholder ? 'data-tour-panel-host' : 'data-tour-layer-host';
      return doc.querySelector(`[${marker}]`) ?? doc.body;
    }

    /** Updates the step or the getter without focusing the owner controls. */
    function Fixture() {
      const [revision, setRevision] = useState(0);
      const [current, setCurrent] = useState(0);
      const [open, setOpen] = useState(true);
      const getPopupContainer = useMemo(() => lookup.bind(null), [revision]);
      const late = profile === 'late-host';
      const markers = { 'data-tour-layer-host': '', 'data-tour-panel-host': '' };
      const firstHost = { id: 'tour-host-one', 'data-tour-host': '', ...markers };
      const secondHost = { id: 'tour-host-two', 'data-tour-host': '', ...late ? markers : {} };

      return h(antd.ConfigProvider, { theme },
        (!late || current > 0) && h('div', secondHost),
        h('div', firstHost),
        h('div', { style: { margin: 120 } },
          h('button', { id: 'tour-update-target' }, 'Target'),
          h('button', {
            id: 'tour-update-getter', onClick: () => setRevision(n => n + 1)
          }, 'Renew getter'),
          h('button', { id: 'tour-update-step', onClick: () => setCurrent(1) }, 'Next step'),
          h('button', { id: 'tour-update-close', onClick: () => setOpen(false) }, 'Close Tour'),
          h(antd.Tour, { open, current, steps, getPopupContainer })
        )
      );
    }

    const root = ReactDOM.createRoot(document.querySelector('main'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, profile);
  assert.equal(version, antDesignReactReference.version);
}

/** Allows the detached trigger and the popup to finish their separate layout effects. */
async function settle(page, frames = 5) {
  await page.evaluate(async frames => {
    for (let frame = 0; frame < frames; frame++) await new Promise(requestAnimationFrame);
  }, frames);
}

/** Records each current layer relative to the originally mounted nodes. */
async function frame(page, nodes) {
  return page.evaluate(previous => {
    /** Includes identity even when another layer changes its trigger or container. */
    function layer(selector, original) {
      const node = document.querySelector(selector);
      return { target: node.closest('[data-tour-host]')?.id, same: node === original };
    }

    const field = document.querySelector('[aria-label="Tour draft"]');
    return {
      mask: layer('.ant-tour-mask', previous.mask),
      placeholder: layer('.ant-tour-target-placeholder', previous.placeholder),
      panel: layer('.ant-tour', previous.panel),
      draft: {
        same: field === previous.draft,
        value: field.value,
        selection: [field.selectionStart, field.selectionEnd],
        focused: field.ownerDocument.activeElement === field
      }
    };
  }, nodes);
}

/** Updates the selected DOM markers and uses the public owner to commit the change. */
async function capture(browser, scripts, profile) {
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
    await mount(page, scripts, profile.id);
    const panel = page.locator('.ant-tour').filter({ visible: true });
    const draft = panel.getByRole('textbox', { name: 'Tour draft' });
    await panel.getByText('First step', { exact: true }).waitFor();
    await settle(page, 8);
    await draft.fill('Edited tour');
    await draft.evaluate(node => node.setSelectionRange(1, 4));
    const nodes = {
      mask: await page.locator('.ant-tour-mask').elementHandle(),
      placeholder: await page.locator('.ant-tour-target-placeholder').elementHandle(),
      panel: await panel.elementHandle(),
      draft: await draft.elementHandle()
    };
    const initial = await frame(page, nodes);

    await page.evaluate(markers => {
      for (const marker of markers) {
        document.getElementById('tour-host-one').removeAttribute(`data-tour-${marker}-host`);
        document.getElementById('tour-host-two').setAttribute(`data-tour-${marker}-host`, '');
      }
    }, profile.markers);
    await settle(page);
    const beforeUpdate = await frame(page, nodes);

    await page.locator(`#tour-update-${profile.action}`).evaluate(node => node.click());
    const title = profile.action === 'step' ? 'Second step' : 'First step';
    await panel.getByText(title, { exact: true }).waitFor();
    await settle(page);
    const updated = await frame(page, nodes);

    await page.locator('#tour-update-close').evaluate(node => node.click());
    await panel.waitFor({ state: 'hidden' });
    await settle(page);
    const layers = page.locator('.ant-tour,.ant-tour-mask,.ant-tour-target-placeholder');
    const remaining = await layers.count();
    assert.ok(diagnostics.every(message => message === rootWarning), diagnostics.join('\n'));
    return { ...profile, initial, beforeUpdate, updated, remaining, diagnostics };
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
  for (const profile of profiles) {
    const sample = await capture(browser, scripts, profile);
    assert.deepEqual(await capture(browser, scripts, profile), sample);
    cases.push(sample);
  }
  const reference = { ...antDesignReactReference, browser: browser.version(), viewport, repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
