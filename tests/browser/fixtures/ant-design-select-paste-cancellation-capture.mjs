// Captures clipboard edits in the published selectors.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  observeSelectPaste, observeSelectPasteInsertion, selectPasteComponents, selectPasteInsertions
} from '../select/select-paste-cancellation-driver.ts';

/** Attaches a native ancestor listener after the published input's paste handler. */
function mount({ component, cancel, textarea }) {
  const h = React.createElement;
  const output = document.getElementById('select-paste-events');
  const events = [];

  /** Records clipboard and query data before browser and component writeback. */
  function record(...entry) {
    events.push(entry);
    output.textContent = JSON.stringify(events);
  }

  document.body.addEventListener('paste', event => {
    record('paste', event.clipboardData?.getData('text') ?? '');
    if (cancel) event.preventDefault();
  });

  const search = text => record('search', text);
  const props = {
    'aria-label': 'Clipboard query',
    tokenSeparators(text) {
      if (text) record('tokenize', text);
      return [text];
    },
    onChange: () => record('change'),
    virtual: false,
    transitionName: ''
  };

  let field;
  if (component === 'select') {
    field = h(antd.Select, {
      ...props, mode: 'multiple', options: [{ value: 'leaf', label: 'Leaf' }],
      showSearch: { onSearch: search, filterOption: false }
    });
  }
  else if (component === 'cascader') {
    field = h(antd.Cascader, {
      ...props, multiple: true, options: [{ value: 'leaf', label: 'Leaf' }],
      showSearch: { onSearch: search, filter: () => true }
    });
  }
  else if (component === 'tree-select') {
    field = h(antd.TreeSelect, {
      ...props, multiple: true, treeData: [{ value: 'leaf', title: 'Leaf' }],
      showSearch: { onSearch: search, filterTreeNode: false }
    });
  }
  else {
    field = h(antd.AutoComplete, {
      ...props, options: [{ value: 'leaf', label: 'Leaf' }],
      components: textarea ? { input: 'textarea' } : undefined,
      onChange: text => record('change', text),
      showSearch: { onSearch: search, filterOption: false }
    });
  }

  ReactDOM.createRoot(document.querySelector('main')).render(field);
  return antd.version;
}

/** Records the outcome in a fresh browser context using verified Source scripts. */
async function capture(browser, scripts, component, cancel, insertion) {
  const { locale, timeZone, version } = antDesignReactReference;
  const page = await browser.newPage({ locale, timezoneId: timeZone });
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (['error', 'warning'].includes(message.type())) errors.push(message.text());
  });
  try {
    await page.route('https://select-paste.test/**', route => route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><link rel="icon" href="data:,"><main></main><output id="select-paste-events">[]</output>'
    }));
    await page.goto('https://select-paste.test/');
    for (const content of scripts) await page.addScriptTag({ content });
    assert.equal(await page.evaluate(mount, { component, cancel, textarea: insertion?.textarea }), version);

    if (insertion) {
      const observation = await observeSelectPasteInsertion(page, insertion);
      assert.deepEqual(errors, [], insertion.id);
      return { id: insertion.id, ...observation };
    }

    const observation = await observeSelectPaste(page, cancel);
    assert.deepEqual(errors, [], component);
    return { component, cancel, ...observation };
  }
  finally {
    await page.close();
  }
}

const output = process.argv[2] ?? new URL(
  '../../reference/ant-design-select-paste-cancellation-reference.json', import.meta.url
);
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const cases = [];
  for (const component of selectPasteComponents) {
    for (const cancel of [true, false]) {
      const sample = await capture(browser, scripts, component, cancel);
      assert.deepEqual(await capture(browser, scripts, component, cancel), sample);
      cases.push(sample);
    }
  }

  const insertions = [];
  for (const profile of selectPasteInsertions) {
    const sample = await capture(browser, scripts, profile.component, false, profile);
    assert.deepEqual(await capture(browser, scripts, profile.component, false, profile), sample);
    insertions.push(sample);
  }

  const reference = { ...antDesignReactReference, browser: browser.version(), repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases, insertions }, null, 2) + '\n');
}
finally {
  await browser.close();
}
