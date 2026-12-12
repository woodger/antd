// Captures popup suppression and public callback order with the pinned React components.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  actOnEmptyOptions, choiceData, choiceFamilies, emptyOptionsCases, readEmptyOptions
} from '../choice-empty-options-driver.ts';

const viewport = { width: 960, height: 640 };

/** Mounts an owner that can replace the data or fallback without remounting the field. */
function mount({ family, data, settings }) {
  const { createElement: h, useState } = React;
  const events = [];
  const output = document.getElementById('empty-options-events');

  /** Retains every notification, including repeated attempts to open a suppressed popup. */
  function record(...entry) {
    events.push(entry);
    output.textContent = JSON.stringify(events);
  }

  /** Keeps the original editor attributes and ref on the replacement input. */
  function editor(props, ref) {
    return h('input', { ...props, ref });
  }
  const Input = React.forwardRef(editor);

  /** Separates loading options, controlling the query and supplying an empty message. */
  function Fixture() {
    const [items, setItems] = useState(settings.empty ? [] : data);
    const [message, setMessage] = useState(false);
    const [query, setQuery] = useState(undefined);
    const defaultOpen = settings.open === undefined && !settings.initiallyClosed;
    const field = h(antd[family], {
      id: 'empty-options-editor',
      ...(family === 'TreeSelect' ? { treeData: items } : { options: items }),
      style: { width: 260 }, virtual: false, transitionName: '',
      open: settings.open, defaultOpen,
      ...(family === 'Select'
        ? {
            autoFocus: defaultOpen, mode: settings.multiple ? 'multiple' : undefined,
            onActive: key => record('active', key)
          }
        : { multiple: settings.multiple }),
      components: settings.customInput ? { input: Input } : undefined,
      notFoundContent: message ? 'No matches' : settings.fallback ?? null,
      showSearch: {
        searchValue: query, autoClearSearchValue: settings.autoClearSearchValue,
        onSearch: text => record('search', text)
      },
      onOpenChange: open => record('open', open),
      onBlur: () => record('blur'),
      onChange: value => record('change', value)
    });
    return h(antd.ConfigProvider, { theme: { token: { motion: false } } },
      field,
      h('button', { 'data-empty-options': 'load', onClick: () => setItems(data) }, 'Load'),
      h('button', { 'data-empty-options': 'empty', onClick: () => setItems([]) }, 'Empty'),
      h('button', { 'data-empty-options': 'message', onClick: () => setMessage(true) }, 'Message'),
      h('button', { 'data-empty-options': 'hide', onClick: () => setMessage(false) }, 'Hide'),
      h('button', { 'data-empty-options': 'hold', onClick: () => setQuery('z') }, 'Hold'),
      h('button', { 'data-empty-options': 'release', onClick: () => setQuery(undefined) }, 'Release')
    );
  }

  const root = ReactDOM.createRoot(document.getElementById('root'));
  ReactDOM.flushSync(() => root.render(h(Fixture)));
  return antd.version;
}

/** Uses a new page for every owner so closed popup caches cannot cross profiles. */
async function captureCase(browser, scripts, family, settings) {
  const { locale, timeZone: timezoneId, version } = antDesignReactReference;
  const page = await browser.newPage({ viewport, locale, timezoneId });
  page.setDefaultTimeout(7500);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (['error', 'warning'].includes(message.type())) errors.push(message.text());
  });

  try {
    await page.setContent(`<!doctype html><div id="root"></div>
      <output id="empty-options-events">[]</output>`);
    for (const script of scripts) await page.addScriptTag({ content: script });
    const actual = await page.evaluate(mount, { family, settings, data: choiceData });
    assert.equal(actual, version);

    const frames = [];
    for (const step of settings.steps) {
      await actOnEmptyOptions(page, step);
      frames.push({ step, ...await readEmptyOptions(page) });
    }
    assert.deepEqual(errors, []);
    return frames;
  }
  finally {
    await page.close();
  }
}

/** Records each component separately since filtering has different visibility rules. */
async function capture(browser, scripts) {
  const cases = {};
  for (const family of choiceFamilies) {
    cases[family] = {};
    for (const [name, settings] of Object.entries(emptyOptionsCases)) {
      cases[family][name] = await captureCase(browser, scripts, family, settings);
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
