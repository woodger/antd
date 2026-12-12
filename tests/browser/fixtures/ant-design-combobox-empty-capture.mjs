// Measures empty suggestions in the published AutoComplete and Mentions UMD components.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { snapshotRenderEmpty } from '../render-empty-metrics.ts';
import reference from './ant-design-render-empty-reference.json' with { type: 'json' };
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';

const components = ['AutoComplete', 'Mentions'];
const newLocals = ['array', 'empty-array', 'true', 'false'];
const previousCases = reference.cases.filter(sample => !components.includes(sample.component)
  || !newLocals.includes(sample.local));
const newCases = components.flatMap(component => newLocals.map(local => ({
  name: `${component}-local-${local}`, component, renderer: 'text', local
})));

/** Mounts one public consumer and gives its portal a container inside the measurement frame. */
function mount(frame, sample) {
  const { React, ReactDOM, antd } = window;
  const h = React.createElement;
  const Owner = antd[sample.component];
  const localSnippet = h('span', { key: 'local', 'data-render-empty-local': '' }, 'Local custom');
  const globalSnippet = h(React.Fragment, { key: 'global' },
    h('span', { 'data-render-empty-custom': '' }, 'Global custom'),
    h('button', { type: 'button' }, 'Empty global action 0'),
    h('input', { 'aria-label': 'Empty global draft', defaultValue: 'Fresh global draft' }));
  const plain = { null: null, false: false, true: true, zero: 0, empty: '', 'empty-array': [] };
  const locals = { ...plain, text: 'Local empty', snippet: localSnippet,
    array: ['Local start|', [0, false, null, localSnippet], '|end'] };
  const renderEmpty = name => {
    const values = { ...plain, undefined, text: `Global ${name}`, snippet: globalSnippet,
      array: [`Global ${name}|`, [0, false, null, globalSnippet], '|end'] };
    return values[sample.renderer];
  };
  const props = {
    options: [],
    'aria-label': `Empty ${sample.component}`,
    getPopupContainer: () => frame,
    notFoundContent: locals[sample.local],
    ...(sample.component === 'AutoComplete' ? { defaultOpen: true } : {})
  };
  let content = h(Owner, props);
  if (sample.nested) {
    content = h(antd.ConfigProvider, {
      renderEmpty: name => sample.nested === 'false' ? false : `Nested ${name}`
    }, content);
  }
  const root = ReactDOM.createRoot(frame.querySelector('[data-react-root]'));
  const provider = { renderEmpty, theme: { token: { motion: false } } };
  ReactDOM.flushSync(() => root.render(h(antd.ConfigProvider, provider, content)));
  return root;
}

/** Starts an actual mentions query because filling a textarea alone does not fire keyup. */
async function measure(page, sample) {
  const frame = page.locator('[data-render-empty-frame]');
  const root = await frame.evaluateHandle(mount, sample);
  try {
    let popupVisible;
    if (sample.component === 'Mentions') {
      await frame.locator('textarea').pressSequentially('@missing');
      const empty = frame.locator('.ant-mentions-dropdown-menu-item-disabled');
      await empty.waitFor({ state: 'visible' });
      popupVisible = await empty.isVisible();
    }
    else {
      // Wait for the mount effect that enables rc-select's initial open request.
      await page.evaluate(() => new Promise(resolve => {
        requestAnimationFrame(() => requestAnimationFrame(resolve));
      }));
      const editor = frame.getByRole('combobox');
      popupVisible = await editor.getAttribute('aria-expanded') === 'true';
      if (popupVisible) {
        await frame.locator('.ant-select-item-empty').waitFor({ state: 'visible' });
      }
    }
    return { ...sample, popupVisible, snapshot: await page.evaluate(snapshotRenderEmpty, sample.component) };
  }
  finally {
    await root.evaluate(root => root.unmount());
    await root.dispose();
  }
}

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
  args: process.platform === 'linux' ? ['--enable-gpu', '--use-angle=vulkan'] : ['--enable-gpu']
});

try {
  const page = await browser.newPage({ viewport: reference.viewport, locale: 'en-US', timezoneId: 'UTC' });
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.setContent('<!doctype html><html lang="en"><body><div data-render-empty-frame style="width:300px"><div data-react-root></div></div></body></html>');
  for (const content of loadAntDesignReactScripts()) {
    await page.addScriptTag({ content });
  }
  assert.equal(await page.evaluate(() => window.antd.version), antDesignReactReference.version);
  assert.equal(await page.evaluate(() => document.compatMode), reference.reference.documentMode);

  const cases = [];
  for (const sample of [...previousCases, ...newCases]) {
    cases.push(components.includes(sample.component) ? await measure(page, sample) : sample);
  }
  assert.deepEqual(errors, []);
  const metadata = {
    ...reference.reference,
    scope: 'Current consumers only. Existing measurements outside AutoComplete and Mentions are retained.',
    comboboxOperation: 'Reopen each local and global case with public props and type @missing in Mentions to trigger a real empty list. Record visible blank panels separately from hidden panels.'
  };
  writeFileSync(process.argv[2], JSON.stringify({ ...reference, reference: metadata, cases }, null, 2) + '\n');
  console.log(`Measured ${cases.filter(sample => components.includes(sample.component)).length} React cases.`);
}
finally {
  await browser.close();
}
