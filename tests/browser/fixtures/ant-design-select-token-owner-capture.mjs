// Records the published Select's search and selection callbacks when tokenSeparators updates its owner.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import { observeSelectTokenOwner, selectTokenOwnerProfiles } from '../select/select-token-owner-driver.ts';

/** Mounts a controlled Select with independently replaceable callbacks and options. */
function mount(profile) {
  const h = React.createElement;
  const events = [];
  const output = document.querySelector('#select-token-owner-events');

  /** Records the revision that supplied a callback even if the editor has unmounted. */
  function record(...event) {
    events.push(event);
    output.textContent = JSON.stringify(events);
  }

  /** Changes the two leaf options during the tokenizer, before it returns the parts. */
  function Owner() {
    const [revision, setRevision] = React.useState(0);
    const [value, setValue] = React.useState(['a']);
    const options = [
      { value: 'a', label: 'Alpha', revision },
      { value: revision ? 'replacement-b' : 'b', label: 'Beta', revision },
      { value: revision ? 'replacement-c' : 'c', label: 'Gamma', revision }
    ];
    const field = revision && profile.reaction === 'remove' ? null : h(antd.Select, {
      'aria-label': 'Token owner', mode: profile.mode, options, value,
      components: profile.intrinsic ? { input: 'input' } : undefined,
      style: { width: 300 }, transitionName: '', virtual: false,
      allowClear: profile.clear ? { label: 'Clear token owner' } : undefined,
      maxCount: profile.clear === 'limit' ? 1 : undefined,
      tokenSeparators(text) {
        record('tokenize', revision, text);
        if (profile.clear === 'restore' && text === '') return ['Beta'];
        if (!revision && profile.reaction !== 'keep' && ['query', 'Beta,Gamma'].includes(text)) {
          ReactDOM.flushSync(() => setRevision(1));
        }
        return profile.split ? text.split(',') : [text];
      },
      onClear() {
        record('clear', revision);
        if (!revision && profile.reaction !== 'keep') ReactDOM.flushSync(() => setRevision(1));
      },
      onChange(next, records) {
        record('change', revision, next, records.map(option => option.revision ?? null));
        setValue(next);
      },
      onSelect(next, option) { record('select', revision, next, option.revision ?? null); },
      showSearch: { onSearch(text) { record('search', revision, text); }, filterOption: false },
      onOpenChange(open) { record('open', revision, open); },
      onBlur() { record('blur', revision); }
    });
    return h('section', { id: 'select-token-owner-fixture', 'data-revision': revision }, field);
  }

  ReactDOM.createRoot(document.querySelector('main')).render(h(Owner));
  return antd.version;
}

/** Observes a profile in a fresh context and rejects unexpected diagnostics. */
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
    await page.setContent('<!doctype html><main></main><output id="select-token-owner-events">[]</output>');
    for (const content of scripts) await page.addScriptTag({ content });
    assert.equal(await page.evaluate(mount, profile), version);
    const observation = await observeSelectTokenOwner(page, profile);
    assert.deepEqual(errors, [], profile.id);
    return { profile, ...observation };
  }
  finally {
    await page.close();
  }
}

const output = process.argv[2] ?? new URL(
  '../../reference/ant-design-select-token-owner-reference.json', import.meta.url
);
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const cases = [];
  for (const profile of selectTokenOwnerProfiles) {
    const sample = await capture(browser, scripts, profile);
    assert.deepEqual(await capture(browser, scripts, profile), sample, profile.id);
    cases.push(sample);
  }

  const reference = { ...antDesignReactReference, browser: browser.version(), repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
