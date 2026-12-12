// Records the published Tabs More portal, mask, field and keyboard choice across owner updates.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import {
  antDesignReactReference, loadAntDesignReactScripts
} from './ant-design-react-source.mjs';

const viewport = { width: 1100, height: 760 };
const profiles = ['same', 'existing', 'added', 'replaced', 'opening', 'closed', 'force'];
const css = {
  popup: '.ant-tabs-dropdown',
  mask: '.ant-tabs-dropdown-mask',
  draft: '[aria-label="More draft"]'
};

/** Mounts the published Tabs with the same hidden keys and an editable field inside More. */
async function mount(page, scripts, mode, profile) {
  await page.setContent('<!doctype html><main></main><output id="more-source-selected">0</output>');
  for (const content of scripts) await page.addScriptTag({ content });

  const version = await page.evaluate(({ mode, profile }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useState } = React;
    const theme = { token: { motion: false } };
    const late = ['added', 'replaced', 'opening'].includes(profile);
    const controlled = ['closed', 'opening', 'force'].includes(profile);
    window.moreLookedUp = false;

    /** Reads the target without changing a React owner during rendering. */
    function lookup(trigger) {
      window.moreLookedUp = true;
      const doc = trigger.ownerDocument;
      const mounted = doc.querySelector('[data-more-target="mounted"]');
      return mounted ?? doc.querySelector('[data-more-target]') ?? doc.body;
    }

    /** Retains the original OperationNode menu beside an uncontrolled field. */
    function wrapMenu(menu) {
      return h('div', null, h('input', { 'aria-label': 'More draft', defaultValue: 'Initial draft' }),
        menu);
    }

    /** Changes tab data and any late host in a single owner update. */
    function Fixture() {
      const [updated, setUpdated] = useState(false);
      const [visible, setVisible] = useState(profile !== 'opening');
      const items = Array.from({ length: 10 }, (_, index) => ({
        key: String(index),
        label: index === 9 ? updated ? 'Updated hidden tab' : 'Initial hidden tab'
          : `Visible tab ${index}`,
        children: `Pane ${index}`
      }));
      const more = {
        icon: 'More tabs',
        trigger: 'click',
        mask: profile === 'existing',
        forceRender: profile === 'force',
        popupRender: wrapMenu,
        ...(controlled ? { visible, onVisibleChange: setVisible } : {}),
        ...(mode === 'more' ? { getPopupContainer: lookup } : {})
      };
      const root = mode === 'root' ? { getPopupContainer: lookup } : {};
      const first = { id: 'more-host-one', 'data-more-host': '', 'data-more-target': '' };
      const marker = late ? { 'data-more-target': 'mounted' } : {};
      const second = { id: 'more-host-two', 'data-more-host': '', ...marker };

      /** Records the active key after More dispatches its real tab selection. */
      function select(key) {
        document.getElementById('more-source-selected').textContent = key;
        if (controlled) setVisible(false);
      }

      return h(antd.ConfigProvider, { theme,
        getPopupContainer: mode === 'provider' ? lookup : undefined },
      (profile !== 'replaced' || !updated) && h('div', first),
      h('div', { style: {
        margin: 120,
        width: 275
      } },
        h('button', { id: 'more-update', onClick: () => {
          setUpdated(true);
          if (profile === 'opening') setVisible(true);
        } }, 'Update tabs'),
        (profile === 'closed' || profile === 'force') && h(React.Fragment, null,
          h('button', { id: 'more-close', onClick: () => setVisible(false) }, 'Close More'),
          h('button', { id: 'more-reopen', onClick: () => setVisible(true) }, 'Reopen More')),
        h(antd.Tabs, { ...root, items, more, onChange: select })
      ),
      (!late || updated) && h('div', second));
    }

    const owner = ReactDOM.createRoot(document.querySelector('main'));
    ReactDOM.flushSync(() => owner.render(h(Fixture)));
    return antd.version;
  }, { mode, profile });
  assert.equal(version, antDesignReactReference.version);
}

/** Lets the committed portal and its independent mask settle before measuring. */
async function settle(page, frames = 5) {
  await page.evaluate(async count => {
    for (let frame = 0; frame < count; frame++) await new Promise(requestAnimationFrame);
  }, frames);
}

/** Records the raw current destination, node identity and authored field. */
async function snapshot(page, original) {
  return page.evaluate(({ css, original }) => {
    const popup = document.querySelector(css.popup);
    const mask = document.querySelector(css.mask);
    const draft = popup?.querySelector(css.draft);

    return {
      target: popup?.closest('[data-more-host]')?.id ?? null,
      samePanel: Boolean(popup && popup === original?.panel),
      mask: mask?.closest('[data-more-host]')?.id ?? null,
      sameMask: Boolean(mask && mask === original?.mask),
      hiddenLabel: popup?.textContent?.match(/(?:Initial|Updated) hidden tab/)?.[0] ?? null,
      draft: draft ? {
        same: draft === original?.draft,
        value: draft.value,
        selection: [draft.selectionStart, draft.selectionEnd],
        focused: draft === draft.ownerDocument.activeElement
      } : null
    };
  }, { css, original });
}

/** Exercises initial or repeated lookup and checks actual keyboard selection afterwards. */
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
    const button = page.locator('.ant-tabs-nav-more');
    const panel = page.locator(css.popup).filter({ visible: true });
    const draft = panel.locator(css.draft);
    const mask = page.locator(css.mask);
    let original = null;
    let initial = null;
    let beforeUpdate = null;
    if (profile === 'opening') {
      await button.waitFor();
      await settle(page);
      assert.equal(await panel.count(), 0);
      assert.equal(await page.evaluate(() => window.moreLookedUp), false);
    }
    else {
      if (profile !== 'closed' && profile !== 'force') await button.click();
      await panel.getByText('Initial hidden tab', { exact: true }).waitFor();
      await settle(page, 8);
      await draft.fill('Edited more draft');
      await draft.evaluate(node => node.setSelectionRange(2, 6));
      original = {
        panel: await panel.elementHandle(),
        draft: await draft.elementHandle(),
        mask: profile === 'existing' ? await mask.elementHandle() : null
      };
      initial = await snapshot(page, original);

      if (profile === 'closed' || profile === 'force') {
        await page.locator('#more-close').evaluate(node => node.click());
        await panel.waitFor({ state: 'hidden' });
      }
      if (['existing', 'closed', 'force'].includes(profile)) await page.evaluate(() => {
        document.getElementById('more-host-one').removeAttribute('data-more-target');
        document.getElementById('more-host-two').setAttribute('data-more-target', '');
      });
      await settle(page);
      beforeUpdate = await snapshot(page, original);
    }

    await page.locator('#more-update').evaluate(node => node.click());
    let closedPayload;
    if (profile === 'closed' || profile === 'force') {
      await settle(page);
      closedPayload = await snapshot(page, original);
      await page.locator('#more-reopen').evaluate(node => node.click());
    }

    await panel.getByText('Updated hidden tab', { exact: true }).waitFor();
    await settle(page);
    const updated = await snapshot(page, original);

    await button.press('ArrowDown');
    await button.press('ArrowDown');
    await button.press('Enter');
    await settle(page);
    const selected = await page.locator('#more-source-selected').textContent();
    assert.match(selected ?? '', /^[1-9]$/, 'The More button should select a hidden tab');
    const selection = {
      key: selected,
      open: await panel.count() === 1,
      triggerFocused: await button.evaluate(node => node === node.ownerDocument.activeElement)
    };
    return { mode, profile, initial, beforeUpdate, closedPayload, updated, selection, diagnostics };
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

  // Report the provider mode and profile when the first capture fails.
  async function capturePanel(mode, profile) {
    try {
      return await capture(browser, scripts, mode, profile);
    }
    catch (error) {
      throw new Error(`Tabs More ${mode}/${profile} capture failed`, { cause: error });
    }
  }

  for (const mode of ['root', 'more', 'provider']) {
    for (const profile of profiles) {
      if (profile === 'force' && mode !== 'more') continue;
      const sample = await capturePanel(mode, profile);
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
