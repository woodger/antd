// Records rc-trigger portal lookup when the owner renders a destination and updates the popup together.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';

const viewport = { width: 1100, height: 760 };

/** Mounts a trigger with a stable getter and a destination controlled by the same update. */
async function mount(page, scripts, family, order, replace) {
  await page.setContent('<!doctype html><main style="margin:100px"></main>');
  for (const content of scripts) await page.addScriptTag({ content });

  const version = await page.evaluate(({ family, order, replace }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useState } = React;
    const theme = { token: { motion: false } };
    const rootClass = { root: 'popup-commit-surface' };
    const choiceClass = { popup: rootClass };
    const trigger = ['click'];
    const startsOpen = family !== 'dropdown' && family !== 'picker';
    const inherited = family === 'popover' || family === 'tree-select';

    /** Uses the old destination until the new host appears in the trigger's document. */
    function lookup(anchor) {
      const document = anchor.ownerDocument;
      return document.getElementById('popup-commit-new') ?? document.getElementById('popup-commit-old');
    }

    /** Commits the new host with either an open request or a new content prop. */
    function Fixture() {
      const [updated, setUpdated] = useState(false);
      const [open, setOpen] = useState(startsOpen);
      const label = updated ? 'Updated popup' : 'Initial popup';
      const items = [{ key: 'one', value: 'one', title: label, label }];
      const anchor = h('button', { type: 'button' }, 'Popup trigger');
      const previousHost = h('div', { id: 'popup-commit-old', 'data-commit-host': '' });
      const host = updated ? h('div', { id: 'popup-commit-new', 'data-commit-host': '' }) : null;
      const props = {
        open,
        onOpenChange: next => setOpen(next),
        getPopupContainer: inherited ? undefined : lookup
      };
      const choice = { ...props, classNames: choiceClass, style: { width: 180 } };
      let control;
      if (family === 'popover') {
        control = h(antd.Popover, {
          ...props, title: label, trigger, classNames: rootClass,
          content: h('input', { 'aria-label': 'Popup draft', defaultValue: 'Initial draft' })
        }, anchor);
      }
      else if (family === 'dropdown') {
        control = h(antd.Dropdown, { ...props, trigger, menu: { items }, classNames: rootClass }, anchor);
      }
      else if (family === 'select') {
        control = h(antd.Select, { ...choice, options: items });
      }
      else if (family === 'tree-select') {
        control = h(antd.TreeSelect, { ...choice, treeData: items });
      }
      else if (family === 'cascader') {
        control = h(antd.Cascader, { ...choice, options: items });
      }
      else {
        control = h(antd.DatePicker, { ...choice, renderExtraFooter: () => label });
      }

      return h(antd.ConfigProvider, { theme, getPopupContainer: inherited ? lookup : undefined },
        replace ? null : previousHost,
        h('button', { id: 'popup-commit-update', onClick: () => {
          setUpdated(true);
          setOpen(true);
        } }, 'Update popup'),
        order === 'before' ? host : null,
        control,
        replace && !updated ? previousHost : null,
        order === 'after' ? host : null);
    }

    ReactDOM.flushSync(() => ReactDOM.createRoot(document.querySelector('main')).render(h(Fixture)));
    return antd.version;
  }, { family, order, replace });
  assert.equal(version, antDesignReactReference.version);
}

/** Reads the visible popup and the container that owns it after layout settles. */
async function readTarget(panel, label) {
  const content = panel.getByText(label, { exact: true });
  await content.waitFor();
  return panel.evaluate(node => node.closest('[data-commit-host]')?.id ?? null);
}

/** Checks the settled initial phase and the joint update using a fresh browser page. */
async function capture(browser, scripts, family, order, replace) {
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
    await mount(page, scripts, family, order, replace);
    const panel = page.locator('.popup-commit-surface').filter({ visible: true });
    const initiallyOpen = family !== 'dropdown' && family !== 'picker';
    const initial = initiallyOpen ? await readTarget(panel, 'Initial popup') : null;
    if (!initiallyOpen) assert.equal(await panel.count(), 0);
    if (replace) await panel.getByRole('textbox', { name: 'Popup draft', exact: true }).fill('Retained draft');

    await page.locator('#popup-commit-update').evaluate(button => button.click());
    await page.evaluate(() => new Promise(resolve =>
      requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const updated = await readTarget(panel, 'Updated popup');
    assert.deepEqual(diagnostics, []);
    return { family, order, replace, initial, updated };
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
  for (const family of ['popover', 'dropdown', 'select', 'tree-select', 'cascader', 'picker']) {
    for (const order of ['before', 'after']) {
      for (const replace of family === 'popover' ? [false, true] : [false]) {
        const sample = await capture(browser, scripts, family, order, replace);
        assert.deepEqual(await capture(browser, scripts, family, order, replace), sample);
        cases.push(sample);
      }
    }
  }
  const reference = { ...antDesignReactReference, browser: browser.version(), viewport, repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
