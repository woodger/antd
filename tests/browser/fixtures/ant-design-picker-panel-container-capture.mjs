// Records how the published picker resolves its portal when the visible panel changes.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import {
  antDesignReactReference, loadAntDesignReactScripts
} from './ant-design-react-source.mjs';

const viewport = { width: 1100, height: 760 };
const profiles = [
  ['date', 'local', 'same', 'month', 'draft'],
  ['date', 'provider', 'existing', 'month', 'draft'],
  ['date', 'local', 'added', 'month', 'editor'],
  ['date', 'provider', 'replaced', 'month', 'editor'],
  ['date-range', 'provider', 'same', 'month', 'draft'],
  ['date-range', 'local', 'existing', 'year', 'editor'],
  ['date-range', 'provider', 'added', 'month', 'editor'],
  ['date-range', 'local', 'replaced', 'month', 'editor'],
  ['date', 'local', 'existing', 'mode', 'editor'],
  ['date-range', 'provider', 'existing', 'endpoint', 'editor'],
  ['time', 'local', 'existing', 'hour', 'editor'],
  ['time-range', 'provider', 'existing', 'hour', 'editor']
];

/** Mounts one picker and lets its own panel callback commit the late hosts. */
async function mount(page, scripts, family, source, host) {
  await page.setContent('<!doctype html><main style="margin:100px"></main>');
  for (const content of scripts) await page.addScriptTag({ content });

  const version = await page.evaluate(({ family, source, host }) => {
    const { antd, dayjs, React, ReactDOM } = window;
    const { createElement: h, useState } = React;
    const [kind, range] = family.split('-');
    const time = kind === 'time';
    const Root = time ? antd.TimePicker : antd.DatePicker;
    const Picker = range ? Root.RangePicker : Root;
    const first = dayjs('2025-06-18T10:15:00');
    const end = dayjs('2025-06-20T11:15:00');
    const defaultValue = range ? [first, time ? end.date(18) : end] : first;
    const theme = { token: { motion: false } };
    window.pickerPanelEvents = [];

    /** Reads a live DOM marker through the real selector root supplied by the trigger. */
    function lookup(anchor) {
      const doc = anchor.ownerDocument;
      const mounted = doc.getElementById('picker-panel-host-mounted');
      return mounted ?? doc.querySelector('[data-picker-panel-target]') ?? doc.body;
    }

    /** Keeps an editable node in the popup so remount and caret changes are observable. */
    function footer() {
      return h('input', { 'aria-label': 'Panel draft', defaultValue: 'Initial draft' });
    }

    /** Exposes panel, calendar and commit events without causing extra owner renders. */
    function Fixture() {
      const [mounted, setMounted] = useState(false);

      /** Observes the view change before replacing a host in the same React commit. */
      function panelChange() {
        window.pickerPanelEvents.push('panel');
        if (host === 'added' || host === 'replaced') setMounted(true);
      }

      return h(antd.ConfigProvider, { theme,
        getPopupContainer: source === 'provider' ? lookup : undefined },
      h('button', { id: 'picker-panel-outside' }, 'Outside picker'),
      (host !== 'replaced' || !mounted) && h('div', {
        id: 'picker-panel-host-one', 'data-picker-panel-host': '', 'data-picker-panel-target': ''
      }),
      h('div', { id: 'picker-panel-selector' }, h(Picker, {
        defaultValue,
        needConfirm: time,
        getPopupContainer: source === 'local' ? lookup : undefined,
        renderExtraFooter: footer,
        onPanelChange: panelChange,
        onCalendarChange: () => window.pickerPanelEvents.push('calendar'),
        onChange: () => window.pickerPanelEvents.push('change')
      })),
      host === 'existing' && h('div', { id: 'picker-panel-host-two', 'data-picker-panel-host': '' }),
      mounted && h('div', { id: 'picker-panel-host-mounted', 'data-picker-panel-host': '' }));
    }

    const root = ReactDOM.createRoot(document.querySelector('main'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, { family, source, host });
  assert.equal(version, antDesignReactReference.version);
}

/** Waits for the committed portal and the picker's layout updates. */
async function settle(page) {
  await page.evaluate(async () => {
    for (let index = 0; index < 5; index++) await new Promise(requestAnimationFrame);
  });
}

/** Records the host, mounted content, selected values and current editor focus. */
async function snapshot(page, original) {
  return page.evaluate(previous => {
    const popup = document.querySelector('.ant-picker-dropdown:not(.ant-picker-dropdown-hidden)');
    const field = popup?.querySelector('[aria-label="Panel draft"]');
    const editors = Array.from(document.querySelectorAll('#picker-panel-selector input'));
    const active = document.activeElement;
    const header = Array.from(popup?.querySelectorAll('.ant-picker-header-view') ?? [],
      node => node.textContent.trim());
    const hours = Array.from(popup?.querySelectorAll(
      '.ant-picker-time-panel-column:first-child .ant-picker-time-panel-cell-selected'
    ) ?? [], node => node.textContent.trim());

    return {
      host: popup?.closest('[data-picker-panel-host]')?.id ?? null,
      samePanel: popup === previous.panel,
      header,
      hours,
      editors: editors.map(editor => editor.value),
      activeEditor: editors.indexOf(active),
      selection: editors.includes(active) ? [active.selectionStart, active.selectionEnd] : null,
      draft: field ? {
        same: field === previous.draft,
        value: field.value,
        focused: field === active,
        selection: [field.selectionStart, field.selectionEnd]
      } : null,
      events: window.pickerPanelEvents
    };
  }, original);
}

/** Invokes an existing editor or panel control without changing the test's current focus. */
async function changePanel(page, popup, action) {
  if (action === 'endpoint') {
    await page.locator('#picker-panel-selector input').last().focus();
    return;
  }

  let control;
  if (action === 'hour') {
    const column = popup.locator('.ant-picker-time-panel-column').first();
    control = column.getByText('12', { exact: true });
  }
  else if (action === 'mode') {
    control = popup.locator('.ant-picker-month-btn').first();
  }
  else {
    const selector = action === 'year' ? '.ant-picker-header-super-next-btn'
      : '.ant-picker-header-next-btn';
    control = popup.locator(selector).filter({ visible: true }).last();
  }
  await control.evaluate(node => node.click());
}

/** Compares an inactive marker, the actual panel update and subsequent outside dismissal. */
async function capture(browser, scripts, profile) {
  const [family, source, host, action, focus] = profile;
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
    await mount(page, scripts, family, source, host);
    const editor = page.locator('#picker-panel-selector input').first();
    await editor.click();

    const popup = page.locator('.ant-picker-dropdown').filter({ visible: true });
    const draft = popup.getByRole('textbox', { name: 'Panel draft' });
    await draft.waitFor();
    await settle(page);
    if (focus === 'draft') {
      await draft.fill('Edited panel draft');
      await draft.evaluate(node => node.setSelectionRange(2, 7));
    }
    else {
      await editor.evaluate(node => node.setSelectionRange(2, 5));
    }
    const original = { panel: await popup.elementHandle(), draft: await draft.elementHandle() };
    const initial = await snapshot(page, original);

    if (host === 'existing') await page.evaluate(() => {
      document.getElementById('picker-panel-host-one').removeAttribute('data-picker-panel-target');
      document.getElementById('picker-panel-host-two').setAttribute('data-picker-panel-target', '');
    });
    await settle(page);
    const before = await snapshot(page, original);

    await changePanel(page, popup, action);
    await settle(page);
    const updated = await snapshot(page, original);
    assert.ok(updated.draft, `Missing live popup after ${action}`);
    assert.equal(await popup.count(), 1);

    await page.locator('#picker-panel-outside').click();
    await popup.waitFor({ state: 'hidden' });
    assert.deepEqual(diagnostics, []);
    return { family, source, host, action, focus, initial, before, updated };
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

  // Record only reproducible results and identify the failing profile on error.
  async function recordProfile(profile) {
    try {
      const sample = await capture(browser, scripts, profile);
      assert.deepEqual(await capture(browser, scripts, profile), sample);
      cases.push(sample);
    }
    catch (error) {
      throw new Error(`Picker capture failed for ${profile.join('/')}`, { cause: error });
    }
  }

  for (const profile of profiles) {
    await recordProfile(profile);
  }
  const reference = { ...antDesignReactReference, browser: browser.version(), viewport, repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
