// Captures the keys that open Cascader and the keys that stay in the closed editor.
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import { drainSelectSurface } from '../select-surface-driver.ts';
import {
  actOnClosedEditor, closedEditorCases, closedEditorOptions, readClosedEditor
} from '../cascader/cascader-closed-editor-driver.ts';

const viewport = { width: 960, height: 640 };

/** Mounts an ordinary field or an authored textarea with the same opening owner. */
function mount({ settings, options }) {
  const { createElement: h, forwardRef } = React;
  const { Cascader, ConfigProvider } = antd;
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
  const field = h(Cascader, {
    id: 'closed-editor', options, style: { width: 240 }, transitionName: '',
    open: settings.closed ? false : undefined,
    showSearch: settings.readonly ? false : { searchValue: settings.query },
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
async function capture(browser, scripts) {
  const { locale, timeZone: timezoneId, version } = antDesignReactReference;
  const cases = {};
  for (const [id, settings] of Object.entries(closedEditorCases)) {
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
      const actual = await page.evaluate(mount, { settings, options: closedEditorOptions });
      assert.equal(actual, version);
      const frames = [];
      for (const step of settings.steps) {
        await actOnClosedEditor(page, step);
        await drainSelectSurface(page);
        frames.push({ step, ...await readClosedEditor(page) });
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

const [output] = process.argv.slice(2);
assert.ok(output, 'Pass the reference output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const cases = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), cases);
  const reference = { ...antDesignReactReference, viewport, browser: browser.version(), repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
