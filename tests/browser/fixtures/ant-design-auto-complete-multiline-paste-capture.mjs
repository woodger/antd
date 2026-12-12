// Captures the published AutoComplete's inherited tokenSeparators behavior during clipboard edits.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  autoCompletePasteProfiles, observeAutoCompletePaste
} from '../auto-complete/auto-complete-multiline-paste-driver.ts';

/** Mounts a stock React AutoComplete for the selected public editor and callback settings. */
function mount(profile) {
  const h = React.createElement;
  const events = [];
  const output = document.querySelector('output');

  /** Records native paste and query callbacks without replacing the editor. */
  function record(...event) {
    events.push(event);
    output.textContent = JSON.stringify(events);
  }

  /** Keeps each callback tied to the owner render that supplied it. */
  function Owner() {
    const [revision, setRevision] = React.useState(0);

    /** Logs the tokenizer's input and optionally changes the React owner within the callback. */
    function tokenize(text) {
      record('tokenize', revision, text);
      if (revision === 0 && profile.followup === 'replace') {
        ReactDOM.flushSync(() => setRevision(1));
      }
      return text.split(/\r?\n/);
    }

    /** Sends the authored paste event before the shared rc-select receiver. */
    function onPaste(event) {
      record('paste', revision, event.clipboardData?.getData('text') ?? null);
      if (profile.followup === 'cancel') event.preventDefault();
    }

    const props = {
      'aria-label': 'Paste query', options: [{ value: 'alpha' }, { value: 'beta' }],
      showSearch: { filterOption: false, onSearch: text => record('search', revision, text) },
      onChange: text => record('change', revision, text ?? null),
      onOpenChange: open => record('open', revision, open),
      allowClear: profile.followup === 'clear', virtual: false, transitionName: ''
    };
    if (profile.separators === 'newline') props.tokenSeparators = ['\n'];
    if (profile.separators === 'function') props.tokenSeparators = tokenize;
    if (profile.editor === 'component-input') props.components = { input: 'input' };
    if (profile.editor === 'component-textarea') props.components = { input: 'textarea' };

    const child = profile.editor === 'children' ? h('textarea', { onPaste }) : undefined;
    return h(antd.AutoComplete, props, child);
  }

  if (profile.followup === 'cancel' && profile.editor === 'default') {
    document.body.addEventListener('paste', event => {
      record('paste', 0, event.clipboardData?.getData('text') ?? null);
      event.preventDefault();
    });
  }
  ReactDOM.createRoot(document.querySelector('main')).render(h(Owner));
  return antd.version;
}

/** Keeps each clipboard profile and its browser diagnostics independent. */
async function capture(browser, scripts, profile) {
  const { locale, timeZone, version } = antDesignReactReference;
  const page = await browser.newPage({ locale, timezoneId: timeZone });
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (['error', 'warning'].includes(message.type())) errors.push(message.text());
  });
  try {
    await page.route('https://auto-complete-paste.test/**', route => route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><link rel="icon" href="data:,"><main></main><output id="auto-complete-paste-events"></output>'
    }));
    await page.goto('https://auto-complete-paste.test/');
    for (const content of scripts) await page.addScriptTag({ content });
    assert.equal(await page.evaluate(mount, profile), version);

    const trace = await observeAutoCompletePaste(page, profile);
    assert.deepEqual(errors, [], profile.id);
    return { id: profile.id, ...trace };
  }
  finally {
    await page.close();
  }
}

const output = process.argv[2] ?? new URL('../../reference/ant-design-auto-complete-multiline-paste-reference.json', import.meta.url);
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });

try {
  const cases = [];
  for (const profile of autoCompletePasteProfiles) {
    const sample = await capture(browser, scripts, profile);
    assert.deepEqual(await capture(browser, scripts, profile), sample);
    cases.push(sample);
  }

  const reference = { ...antDesignReactReference, browser: browser.version(), repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
