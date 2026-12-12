// Records selection around configured Mentions separators using the published React build.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';

const viewport = { width: 920, height: 650 };
const profiles = [
  {
    id: 'existing-left', split: ', ', prefix: '@', before: 'Before, @a', after: ', tail',
    key: 'l', option: 'alice', pointer: false
  },
  {
    id: 'insert-left', split: ', ', prefix: '@', before: 'Before@a', after: ', tail',
    key: 'l', option: 'alice', pointer: true
  },
  {
    id: 'right-prefix-overlap', split: '::', prefix: '@', before: '@alph', after: '::buddy',
    key: 'a', option: 'alpha:beta', pointer: true
  },
  {
    id: 'right-delimiter-after-overlap', split: '::', prefix: '@', before: '@alph',
    after: 'B::buddy', key: 'a', option: 'alphab:beta', pointer: false
  },
  {
    id: 'right-partial-separator', split: '::', prefix: '@', before: '@alph', after: ':B::tail',
    key: 'a', option: 'alpha:b', pointer: false
  },
  {
    id: 'right-separator-in-option', split: '::', prefix: '@', before: '@alph',
    after: 'B::buddy', key: 'a', option: 'alphab::buddy', pointer: false
  },
  {
    id: 'right-text-overlap', split: '::', prefix: '@', before: '@a', after: 'ICE::tail',
    key: 'l', option: 'alice', pointer: false
  },
  {
    id: 'utf16-leading-separator', split: '🧭', prefix: '@', before: '🧭@a', after: '🧭End',
    key: 'l', option: 'alice', pointer: false
  },
  {
    id: 'repeated-separators', split: '::', prefix: '@', before: 'Before::::@a', after: '::::tail',
    key: 'l', option: 'alice', pointer: false
  },
  {
    id: 'empty-separator', split: '', prefix: '::', before: '😀::a', after: 'ICErest',
    key: 'l', option: 'alice', pointer: false
  },
  {
    id: 'single-character-separator', split: ',', prefix: '@', before: 'Before,@a', after: ',tail',
    key: 'l', option: 'alice', pointer: false
  },
  {
    id: 'single-character-leading', split: ',', prefix: '@', before: ',@a', after: ',End',
    key: 'l', option: 'alice', pointer: false
  }
];

/** Mounts the text and suggestion for one profile and records public callbacks. */
async function mount(page, sample) {
  await page.evaluate(profile => {
    const { React, ReactDOM, antd } = window;
    const host = document.getElementById('root');
    const log = document.getElementById('split-events');
    const root = window.mentionsSplitRoot ??= ReactDOM.createRoot(host);
    const events = [];
    log.textContent = '[]';

    /** Writes the callback payload independently of the TextArea state. */
    function record(...entry) {
      events.push(entry);
      log.textContent = JSON.stringify(events);
    }

    ReactDOM.flushSync(() => root.render(React.createElement(antd.Mentions, {
      key: profile.id,
      defaultValue: profile.before + profile.after,
      split: profile.split,
      prefix: profile.prefix,
      options: [{ value: profile.option, label: 'Suggestion' }],
      onChange: value => record('change', value),
      onSearch: (value, prefix) => record('search', value, prefix),
      onSelect: (option, prefix) => record('select', option.value, prefix)
    })));
  }, sample);
}

/** Types a query between the original text and its suffix, then selects the suggestion. */
async function observe(page, profile) {
  const editor = page.locator('textarea');
  await editor.focus();
  await editor.evaluate(
    (node, offset) => node.setSelectionRange(offset, offset), profile.before.length
  );
  await editor.press(profile.key);
  const suggestion = page.getByRole('menuitem', { name: 'Suggestion', exact: true });
  await suggestion.waitFor();
  if (profile.pointer) {
    await suggestion.click();
  }
  else {
    await editor.press('Enter');
  }
  await page.waitForFunction(() => {
    const events = JSON.parse(document.getElementById('split-events')?.textContent ?? '[]');
    return events.at(-1)?.[0] === 'select';
  });
  return editor.evaluate(node => ({
    text: node.value,
    selection: [node.selectionStart, node.selectionEnd],
    focused: node === document.activeElement,
    events: JSON.parse(document.getElementById('split-events')?.textContent ?? '[]')
  }));
}

/** Uses a new document for each full set of observations. */
async function capture(browser, scripts) {
  const { version, locale, timeZone: timezoneId } = antDesignReactReference;
  const page = await browser.newPage({ viewport, locale, timezoneId });
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    await page.setContent('<div id="root"></div><output id="split-events"></output>');
    for (const content of scripts) {
      await page.addScriptTag({ content });
    }
    assert.equal(await page.evaluate(() => window.antd.version), version);

    const results = [];
    for (const profile of profiles) {
      await mount(page, profile);
      const observed = await observe(page, profile);
      results.push({ profile, observed });
    }
    assert.deepEqual(errors, []);
    return results;
  }
  finally {
    await page.close();
  }
}

const output = process.argv[2];
assert.ok(output, 'Pass the reference output path');
const { version, revision, archives, locale, timeZone } = antDesignReactReference;
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
  args: process.platform === 'linux' ? ['--enable-gpu', '--use-angle=vulkan'] : ['--enable-gpu']
});
try {
  const cases = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), cases);
  const reference = { version, revision, archiveSha256: archives[2].sha256,
    locale, timeZone, viewport, repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
