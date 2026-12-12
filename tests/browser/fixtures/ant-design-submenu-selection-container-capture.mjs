// Captures Menu container resolution across selection and synchronous owner updates.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  armSubmenuSelection, disposeSubmenuSurfaces, performSubmenuSelection, prepareSubmenuSelection,
  readSubmenuSelection, readSubmenuSelectionEvents, submenuSelectionProfiles
} from '../menu/submenu-selection-container-driver.ts';

const viewport = { width: 1100, height: 760 };

/** Mounts the verified React bundle with stable items, open keys, and container getter. */
async function mount(page, scripts, profile) {
  await page.setContent('<!doctype html><main></main>');
  for (const script of scripts) await page.addScriptTag({ content: script });

  const version = await page.evaluate(profile => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useState } = React;
    const {
      control, initialKeys = [], multiple = true, selectable = true, owner, ownerHost, provider
    } = profile;
    const theme = { token: { motion: false } };
    const events = [];
    let setKeys;
    let setMoved;

    /** Writes the trace without scheduling a render of the owner. */
    function record(event) {
      events.push(event);
      document.getElementById('submenu-selection-events').textContent = JSON.stringify(events);
    }

    /** Replaces the host in the owner render or changes the existing marker directly. */
    function changeHost(phase) {
      const fixture = document.getElementById('submenu-selection-fixture');
      if (!fixture.hasAttribute('data-selection-armed')) return;

      if (owner === phase) {
        if (ownerHost === 'sync') ReactDOM.flushSync(() => setMoved(true));
        else setMoved(true);
      }
      if (owner === 'imperative-select' && phase === 'select') {
        document.getElementById('selection-host-one').removeAttribute('data-selection-target');
        document.getElementById('selection-host-two').setAttribute('data-selection-target', '');
      }
    }

    /** Accepts a selection only in the corresponding controlled profile. */
    function selection(phase, info) {
      record([phase, info.key, info.selectedKeys]);
      if (control === 'accept') setKeys(info.selectedKeys);
      changeHost(phase);
    }

    /** Looks up the current host in the document of the submenu title. */
    function lookup(anchor) {
      return anchor.ownerDocument.querySelector('[data-selection-target]') ?? anchor.ownerDocument.body;
    }

    const items = [{
      key: 'branch-a', label: 'Branch A', popupClassName: 'submenu-selection-panel',
      children: [{ key: 'alpha', label: 'Alpha', 'data-selection-key': 'alpha',
        onClick: ({ key }) => record(['item', key]) }],
      onClick: ({ key }) => {
        record(['branch', key]);
        changeHost('branch');
      }
    }, { key: 'spacer', label: 'Spacer', disabled: true, style: { height: '132px' } }, {
      key: 'branch-b', label: 'Branch B', popupClassName: 'submenu-selection-panel',
      children: [{ key: 'beta', label: 'Beta', 'data-selection-key': 'beta' }]
    }, { key: 'outside', label: 'Outside', 'data-selection-key': 'outside' }];
    const props = {
      items, multiple, selectable, openKeys: ['branch-a', 'branch-b'], defaultSelectedKeys: initialKeys,
      triggerSubMenuAction: 'click',
      ...(provider ? {} : { getPopupContainer: lookup }),
      onSelect: info => selection('select', info), onDeselect: info => selection('deselect', info),
      onClick: ({ key }) => {
        record(['click', key]);
        changeHost('click');
      },
      onOpenChange: keys => {
        record(['open', keys]);
        changeHost('close');
      },
      popupRender: origin => h('div', null, origin, h('input', {
        'aria-label': 'Selection draft', defaultValue: 'Initial draft'
      }))
    };

    /** Owns accepted keys and the portal hosts outside Menu. */
    function Fixture() {
      const [keys, updateKeys] = useState(initialKeys);
      const [moved, updateMoved] = useState(false);
      setKeys = updateKeys;
      setMoved = updateMoved;
      return h('section', {
        id: 'submenu-selection-fixture', style: { position: 'fixed', top: 90, left: 100, width: 280 }
      }, h(antd.ConfigProvider, { theme, getPopupContainer: provider ? lookup : undefined },
        h(antd.Menu, { ...props, selectedKeys: control ? keys : undefined }),
        (!moved || ownerHost === 'retain') && h('div', {
          id: 'selection-host-one', 'data-selection-host': '',
          'data-selection-target': moved ? undefined : ''
        }),
        (moved || !owner || owner === 'imperative-select') && h('div', {
          id: 'selection-host-two', 'data-selection-host': '', 'data-selection-target': moved ? '' : undefined
        })),
      h('button', { id: 'commit-selection', type: 'button', onClick: () => setKeys(['alpha']) },
        'Apply selection'), h('output', { id: 'submenu-selection-events' }, '[]'));
    }

    const root = ReactDOM.createRoot(document.querySelector('main'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, profile);
  assert.equal(version, antDesignReactReference.version);
}

/** Records both open surfaces before and after one activation in a fresh document. */
async function sample(browser, scripts, profile, move) {
  const { locale, timeZone: timezoneId } = antDesignReactReference;
  const page = await browser.newPage({ viewport, locale, timezoneId, reducedMotion: 'reduce' });
  const messages = [];
  page.on('pageerror', error => messages.push(error.message));
  page.on('console', message => {
    if (['warning', 'error'].includes(message.type())) messages.push(message.text());
  });

  // Compare the same surfaces and isolate events emitted by the selection.
  async function observeSelection() {
    const panels = page.locator('.submenu-selection-panel:visible');
    const { command, surfaces } = await prepareSubmenuSelection(page, panels, profile);
    try {
      const before = await readSubmenuSelection(page, surfaces);
      assert.equal(before.panelCount, 2);
      const initialEvents = await readSubmenuSelectionEvents(page);
      if (move) {
        await armSubmenuSelection(page, profile.owner);
        assert.deepEqual(await readSubmenuSelection(page, surfaces), before);
        assert.deepEqual(await readSubmenuSelectionEvents(page), initialEvents);
      }

      await performSubmenuSelection(page, command, profile.action);
      const after = await readSubmenuSelection(page, surfaces);
      const timeline = await readSubmenuSelectionEvents(page);
      assert.deepEqual(messages, []);
      return { before, after, events: timeline.slice(initialEvents.length) };
    }
    finally {
      await disposeSubmenuSurfaces(surfaces);
    }
  }

  try {
    await mount(page, scripts, profile);
    return await observeSelection();
  }
  finally {
    await page.close();
  }
}

/** Requires matching repeats with and without a pending destination change. */
async function capture(browser, scripts, profile) {
  try {
    const stationary = await sample(browser, scripts, profile, false);
    const retargeted = await sample(browser, scripts, profile, true);
    assert.deepEqual(await sample(browser, scripts, profile, false), stationary);
    assert.deepEqual(await sample(browser, scripts, profile, true), retargeted);
    return { id: profile.id, stationary, retargeted };
  }
  catch (error) {
    throw new Error(`Submenu selection capture failed for ${profile.id}`, { cause: error });
  }
}

const output = process.argv[2];
assert.ok(output, 'Pass the reference output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const cases = [];
  for (const profile of submenuSelectionProfiles) cases.push(await capture(browser, scripts, profile));
  const reference = { ...antDesignReactReference, browser: browser.version(), viewport, repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
