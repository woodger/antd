// Records the published picker geometry at document, portal, and local CSS zoom scales.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import {
  clickPickerDocumentAction, editPickerDocumentDraft, openPickerDocumentPanel, pickerDocumentCases, pickerDocumentStyle,
  pickerDocumentTallHeight, pickerDocumentValue, pickerDocumentViewport, readPickerDocumentFrame,
  setPickerDocumentLayout, tabToPickerDocumentAction, updatePickerDocumentZoom, wheelPickerDocumentPanel
} from '../picker-document-plane-driver.ts';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';

const scripts = loadAntDesignReactScripts();
const { version, revision, archives } = antDesignReactReference;
const locale = 'en-US';
const timezoneId = 'UTC';

/** Mounts the four official components with the same layout and authored content as the Svelte fixture. */
async function mountOriginal(page, profile) {
  await page.setContent('<main id="picker-document-stage"></main>');
  await page.addStyleTag({ content: pickerDocumentStyle });
  await page.evaluate(setPickerDocumentLayout, profile);
  for (const content of scripts) await page.addScriptTag({ content });

  const actualVersion = await page.evaluate(({ profile, defaultTime }) => {
    const { React, ReactDOM, antd, dayjs } = window;
    const h = React.createElement;
    const host = document.getElementById('picker-document-stage');
    const picker = {
      date: antd.DatePicker,
      range: antd.DatePicker.RangePicker,
      time: antd.TimePicker,
      'time-range': antd.TimePicker.RangePicker
    }[profile.kind];
    const range = profile.kind.endsWith('range');
    const initial = dayjs(defaultTime);
    const start = 'picker-document-start';
    const end = 'picker-document-end';
    let actions = 0;
    window.takeDocumentPickerActions = () => actions;

    /** Preserves native form controls at the top and bottom of the panel. */
    function panelRender() {
      return h('div', { id: 'picker-document-panel' },
        h('input', { id: 'picker-document-draft', 'aria-label': 'Panel draft', defaultValue: 'Authored input' }),
        h('button', {
          id: 'picker-document-action', type: 'button',
          onClick: () => { actions++; }
        }, 'Lower action'));
    }

    const props = {
      id: range ? { start, end } : start,
      needConfirm: true,
      style: { width: '100%' },
      defaultValue: range ? [initial, initial.add(1, 'day')] : initial,
      panelRender,
      popupAlign: profile.align,
      styles: profile.popupZoom ? { popup: { root: { zoom: profile.popupZoom } } } : undefined,
      getPopupContainer: profile.container ? () => profile.container === 'body'
        ? document.body : host : undefined
    };
    const root = ReactDOM.createRoot(host);
    ReactDOM.flushSync(() => root.render(h(antd.ConfigProvider, {
      theme: { token: { motion: false } }
    }, h(picker, props))));
    return antd.version;
  }, { profile, defaultTime: pickerDocumentValue });
  assert.equal(actualVersion, version);
}

/** Measures stable and live geometry, including wheel and keyboard access on short pages. */
async function observe(page, profile) {
  await mountOriginal(page, profile);
  await openPickerDocumentPanel(page);
  const initial = await readPickerDocumentFrame(page);
  if (profile.update !== undefined) {
    await editPickerDocumentDraft(page);
    await updatePickerDocumentZoom(page, profile.update);
    return { initial, updated: await readPickerDocumentFrame(page) };
  }
  if (!profile.tall) return { initial };

  await wheelPickerDocumentPanel(page, initial.scrollRange);
  const wheel = await readPickerDocumentFrame(page);
  assert.ok(wheel.hit, profile.name);
  await clickPickerDocumentAction(page, wheel.action);

  await tabToPickerDocumentAction(page);
  const keyboard = await readPickerDocumentFrame(page);
  assert.equal(keyboard.focus, 'picker-document-action');
  assert.ok(keyboard.hit);
  await page.keyboard.press('Enter');
  assert.equal(await page.evaluate(() => window.takeDocumentPickerActions()), 2);

  return { initial, wheel, keyboard };
}

const output = process.argv[2];
assert.ok(output, 'Pass the output path');
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
  args: process.platform === 'linux' ? ['--enable-gpu', '--use-angle=vulkan'] : ['--enable-gpu']
});

try {
  const cases = {};
  for (const profile of pickerDocumentCases) {
    const viewport = {
      ...pickerDocumentViewport,
      height: profile.tall ? pickerDocumentTallHeight : pickerDocumentViewport.height
    };
    const page = await browser.newPage({ viewport, locale, timezoneId });
    const issues = [];
    page.on('pageerror', error => issues.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) issues.push(message.text());
    });

    cases[profile.name] = await observe(page, profile);
    assert.deepEqual(issues, [], profile.name);
    await page.close();
  }

  const reference = {
    version, revision, bundleSha256: archives.at(-1).scriptSha256,
    browser: browser.version(), locale, timezoneId
  };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
