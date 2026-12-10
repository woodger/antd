// Captures the opening keys and native caret actions of the published choice controls.
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import { drainSelectSurface } from '../select-surface-driver.ts';
import {
  actOnClosedEditor, closedEditorCases, closedEditorOptions, closedEditorTreeData,
  readClosedEditor, treeSelectClosedEditorCases
} from '../choice-closed-editor-driver.ts';

const viewport = { width: 960, height: 640 };

/** Mounts an ordinary field or an authored textarea with the same opening owner. */
function mount({ component, settings, collection }) {
  const { createElement: h, forwardRef } = React;
  const { ConfigProvider } = antd;
  const output = document.getElementById('closed-editor-events');
  const events = [];

  /** Records opening requests independently of the actual popup state. */
  function record(...event) {
    events.push(event);
    output.textContent = JSON.stringify(events);
  }

  /** Gives a replacement textarea a measurable box. */
  function editor(props, ref) {
    return h('textarea', { ...props, ref, style: { ...props.style, width: 180, height: 38 } });
  }

  const Textarea = forwardRef(editor);
  const search = { searchValue: settings.query };
  if (component === 'TreeSelect') search.autoClearSearchValue = false;
  const field = h(antd[component], {
    id: 'closed-editor', style: { width: 240 }, transitionName: '',
    ...collection,
    open: settings.closed ? false : undefined,
    showSearch: settings.readonly ? false : search,
    components: settings.textarea ? { input: Textarea } : undefined,
    onOpenChange: open => record('open', open),
    onInputKeyDown: event => record('input', event.key, event.defaultPrevented),
    onKeyDown: event => record('selector', event.key, event.defaultPrevented)
  });
  const root = ReactDOM.createRoot(document.getElementById('root'));
  const provider = h(ConfigProvider, { theme: { token: { motion: false } } }, field);
  ReactDOM.flushSync(() => root.render(provider));
  return antd.version;
}

/** Replays actual key events and records the resulting caret and opening ledger. */
async function capture(browser, scripts, component) {
  const { locale, timeZone: timezoneId, version } = antDesignReactReference;
  const cases = {};
  const treeSelect = component === 'TreeSelect';
  const profiles = treeSelect ? treeSelectClosedEditorCases : closedEditorCases;
  for (const [id, settings] of Object.entries(profiles)) {
    const page = await browser.newPage({ viewport, locale, timezoneId });
    page.setDefaultTimeout(7500);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) errors.push(message.text());
    });

    try {
      await page.setContent(`<!doctype html><div id="root"></div>
        <output id="closed-editor-events">[]</output>`);
      for (const script of scripts) await page.addScriptTag({ content: script });
      const collection = treeSelect
        ? { treeData: closedEditorTreeData, virtual: false, multiple: settings.query !== undefined }
        : { options: closedEditorOptions };
      const actual = await page.evaluate(mount, { component, settings, collection });
      assert.equal(actual, version);
      const frames = [];
      for (const step of settings.steps) {
        await actOnClosedEditor(page, step);
        await drainSelectSurface(page);
        frames.push({ step, ...await readClosedEditor(page, component) });
      }
      assert.deepEqual(errors, [], id);
      cases[id] = frames;
    }
    finally {
      await page.close();
    }
  }
  return cases;
}

const [output, component = 'Cascader'] = process.argv.slice(2);
assert.ok(output, 'Pass the reference output path');
assert.ok(component === 'Cascader' || component === 'TreeSelect', 'Pass Cascader or TreeSelect');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const cases = await capture(browser, scripts, component);
  assert.deepEqual(await capture(browser, scripts, component), cases);
  const reference = { ...antDesignReactReference, viewport, browser: browser.version(), repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
