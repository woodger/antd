// Captures the inherited Select collection settings from the published AutoComplete.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import { autoCompleteLimitsProfiles, observeAutoCompleteLimits } from '../auto-complete/auto-complete-limits-driver.ts';

/** Mounts stock React AutoComplete with the public inherited limits. */
function mount(profile) {
  const h = React.createElement;
  const events = [];
  const output = document.getElementById('auto-complete-limits-events');

  /** Preserves raw callback arguments without causing an owner render. */
  function record(...entry) {
    events.push(entry);
    output.textContent = JSON.stringify(events);
  }

  /** Would render a tag summary in Select's multiple mode. */
  function overflow() {
    record('summary');
    return 'Omitted tags';
  }

  const limits = profile === 'plain' ? {} : {
    maxCount: 0, maxTagCount: profile === 'responsive' ? 'responsive' : 0, maxTagTextLength: 1,
    maxTagPlaceholder: profile === 'responsive' ? overflow : 'Omitted tags'
  };

  /** Exposes the actual options received by the semantic callback in an ordinary class. */
  function classNames({ props }) {
    const placeholder = typeof props.maxTagPlaceholder === 'function' ? 'renderer'
      : typeof props.maxTagPlaceholder;
    return { root: `observed-limits-${props.maxCount}-${props.maxTagCount}-${props.maxTagTextLength}-${placeholder}` };
  }

  ReactDOM.createRoot(document.querySelector('main')).render(h(antd.AutoComplete, {
    ...limits,
    'aria-label': 'Limit query', defaultValue: 'original query',
    options: [{ value: 'other long choice', label: 'Other choice' }],
    classNames,
    components: profile === 'responsive' ? { input: 'textarea' } : undefined,
    virtual: false, transitionName: '',
    onChange: value => record('change', value),
    onSelect: value => record('select', value),
    onOpenChange: expanded => record('open', expanded),
    showSearch: { filterOption: false, onSearch: value => record('search', value) }
  }));

  return antd.version;
}

/** Captures all three observable states in a fresh Chromium page. */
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
    await page.setContent('<!doctype html><main></main><output id="auto-complete-limits-events">[]</output>');
    for (const content of scripts) await page.addScriptTag({ content });
    assert.equal(await page.evaluate(mount, profile), version);

    const observation = await observeAutoCompleteLimits(page);
    const warnings = profile === 'plain' ? []
      : ['Warning: [antd: Select] `maxCount` only works with mode `multiple` or `tags`'];
    assert.deepEqual(errors, warnings, profile);
    return { profile, ...observation, warnings };
  }
  finally {
    await page.close();
  }
}

const output = process.argv[2] ?? new URL(
  '../../reference/ant-design-auto-complete-limits-reference.json', import.meta.url
);
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const cases = [];
  for (const profile of autoCompleteLimitsProfiles) {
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
