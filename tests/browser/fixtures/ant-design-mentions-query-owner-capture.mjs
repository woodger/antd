// Captures published Mentions validation and search when a listener updates the owner.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import { mentionsQueryOwnerProfiles, observeMentionsQueryOwner } from '../mentions/mentions-query-owner-driver.ts';

/** Mounts stock React Mentions with listeners tied to the owner render that supplied them. */
function mount(profile) {
  const h = React.createElement;
  const events = [];
  const output = document.getElementById('mentions-query-owner-events');

  /** Writes the exact callback data even if the field is removed during the edit. */
  function record(...event) {
    events.push(event);
    output.textContent = JSON.stringify(events);
  }

  /** Changes the split, options and listeners while a keyup or validation is in progress. */
  function Owner() {
    const [revision, setRevision] = React.useState(0);

    /** Applies the selected update on just the second key. */
    function update(entry, query) {
      if (!revision && profile.startsWith(entry) && query === 'a') {
        ReactDOM.flushSync(() => setRevision(1));
      }
    }

    const props = {
      'aria-label': 'Search mentions',
      prefix: revision ? '#' : '@',
      split: revision ? ':' : ' ',
      options: revision ? [{ value: 'adam', label: 'Adam' }] : [{ value: 'alice', label: 'Alice' }],
      onKeyUp(event) {
        record('key', revision, event.key);
        update('key', event.key);
      },
      validateSearch(query, split) {
        record('validate', revision, query, split);
        update('validate', query);
        return revision === 0;
      },
      onSearch(query, prefix) { record('search', revision, query, prefix); },
      onBlur() { record('blur', revision); }
    };
    const field = revision && profile.endsWith('remove') ? null : h(antd.Mentions, props);
    return h('section', { id: 'mentions-query-owner-fixture', 'data-revision': revision }, field);
  }

  ReactDOM.createRoot(document.querySelector('main')).render(h(Owner));
  return antd.version;
}

/** Records the editor and exact callback order in a fresh browser page. */
async function capture(browser, scripts, profile) {
  const { locale, timeZone, version } = antDesignReactReference;
  const page = await browser.newPage({ locale, timezoneId: timeZone });
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (['warning', 'error'].includes(message.type())) errors.push(message.text());
  });

  try {
    await page.setContent('<!doctype html><main></main><output id="mentions-query-owner-events"></output>');
    for (const content of scripts) await page.addScriptTag({ content });
    assert.equal(await page.evaluate(mount, profile), version);

    const observation = await observeMentionsQueryOwner(page);
    assert.deepEqual(errors, [], profile);
    return { profile, ...observation };
  }
  finally {
    await page.close();
  }
}

const output = process.argv[2] ?? new URL(
  '../../reference/ant-design-mentions-query-owner-reference.json', import.meta.url
);
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const cases = [];
  for (const profile of mentionsQueryOwnerProfiles) {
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
