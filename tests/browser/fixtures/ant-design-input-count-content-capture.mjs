// Measures count fragments using the published React Input, Input.TextArea, and Mentions.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { observeCountContent } from '../input/input-count-content-driver.ts';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';

/** Mounts native count cases with distinct UTF-16 and code point strategies. */
function renderCountContent(target) {
  const { React, ReactDOM, antd } = window;
  const h = React.createElement;

  /** Returns text, a number, and separate nested fragments from the formatter info. */
  function format({ value, count, maxLength }) {
    const summary = h('strong', { key: 'summary' }, `${count} / ${maxLength}`);
    const sample = h('span', { key: 'sample', 'data-count-value': value }, 'units');
    return ['Count ', [false, null, 0], [': ', [summary, ' ', sample]], undefined];
  }

  /** Records the values reported by the input event path in a single trace. */
  function Fixture() {
    const [edits, setEdits] = React.useState([]);
    const common = {
      defaultValue: '😀x',
      maxLength: 12,
      classNames: { count: 'composed-count' }
    };
    const count = { max: 4, strategy: value => Array.from(value).length, show: format };

    return h('form', { 'data-count-content': '' },
      h(antd.Input, {
        ...common, name: 'input', 'aria-label': 'Input with composed count',
        showCount: { formatter: format },
        onChange: event => {
          const value = event.target.value;
          setEdits(entries => [...entries, `input:${value}`]);
        }
      }),
      h(antd.Input.TextArea, {
        ...common, name: 'area', 'aria-label': 'TextArea with composed count',
        showCount: { formatter: () => 'Fallback count' },
        count,
        onChange: event => {
          const value = event.target.value;
          setEdits(entries => [...entries, `area:${value}`]);
        }
      }),
      h(antd.Mentions, {
        defaultValue: '😀z', maxLength: 12, name: 'mentions',
        'aria-label': 'Mentions with composed count', count: { ...count, max: 5 },
        onChange: value => setEdits(entries => [...entries, `mentions:${value}`])
      }),
      h('p', { 'data-count-edits': '' }, edits.join('|')));
  }

  const root = ReactDOM.createRoot(target);
  ReactDOM.flushSync(() => root.render(h(Fixture)));
  return root;
}

const { version, revision } = antDesignReactReference;
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
  args: process.platform === 'linux' ? ['--enable-gpu', '--use-angle=vulkan'] : ['--enable-gpu']
});

try {
  const page = await browser.newPage({ locale: 'en-US', timezoneId: 'UTC' });
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.setContent('<!doctype html><html lang="en"><body><div id="root"></div></body></html>');
  for (const content of loadAntDesignReactScripts()) {
    await page.addScriptTag({ content });
  }
  assert.equal(await page.evaluate(() => window.antd.version), version);
  await page.locator('#root').evaluateHandle(renderCountContent);

  const result = await observeCountContent(page);

  assert.deepEqual(errors, []);
  writeFileSync(process.argv[2], JSON.stringify({ version, revision, ...result }, null, 2) + '\n');
  console.log('Measured nested count fragments, FormData, native selection, and input callbacks.');
}
finally {
  await browser.close();
}
