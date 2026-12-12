// Records structured Empty content and a native draft through an owner update in Ant Design React.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { readEmptyContent } from '../empty-content-metrics.ts';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';

/** Mounts an Empty with a provider image that the owner can override. */
function renderEmptyContent(target) {
  const { React, ReactDOM, antd } = window;
  const h = React.createElement;

  /** Replaces slot arrays while keeping the draft input in the same position. */
  function Fixture() {
    const [updated, setUpdated] = React.useState(false);
    const [hasDraft, setHasDraft] = React.useState(true);
    const image = ['Provider ', [h('a', {
      key: 'image', href: '#empty-image', 'data-empty-fragment': 'illustration'
    }, 'Illustration'), 0, false]];
    const description = [updated ? 'Updated ' : 'No ', [
      h('strong', { key: 'description', 'data-empty-fragment': 'description' }, 'records'),
      ' ', 0, null
    ]];
    const children = [updated ? 'Ready ' : 'Draft ', [0, false, [
      hasDraft ? h('input', {
        key: 'draft', 'data-empty-fragment': 'draft', 'aria-label': 'Empty draft',
        defaultValue: 'initial draft'
      }) : null,
      h('button', {
        key: 'remove', type: 'button', 'data-empty-fragment': 'remove',
        onClick: () => setHasDraft(false)
      }, 'Remove draft')
    ]]];
    const localImage = updated ? ['Local ', [h('em', {
      key: 'local', 'data-empty-fragment': 'local'
    }, 'Illustration'), 0]] : null;

    return h('main', { 'data-empty-content-fixture': '' },
      h('button', { type: 'button', onClick: () => setUpdated(true) }, 'Update Empty content'),
      h(antd.ConfigProvider, { empty: { image } },
        h(antd.Empty, { image: localImage, description }, children)));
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
  await page.locator('#root').evaluateHandle(renderEmptyContent);
  const initial = await page.evaluate(readEmptyContent);
  assert.equal(initial.filter(Boolean).length, 3);
  const field = page.getByRole('textbox', { name: 'Empty draft', exact: true });
  const original = await field.elementHandle();
  await field.fill('edited draft');
  await field.evaluate(node => node.setSelectionRange(1, 5));

  await page.getByRole('button', { name: 'Update Empty content', exact: true }).dispatchEvent('click');
  await page.locator('[data-empty-fragment="local"]').waitFor();

  const updated = await page.evaluate(readEmptyContent);
  const draft = await field.evaluate((node, previous) => ({
    value: node.value,
    selection: [node.selectionStart, node.selectionEnd],
    focused: document.activeElement === node,
    retained: node === previous
  }), original);

  await page.getByRole('button', { name: 'Remove draft', exact: true }).dispatchEvent('click');
  await field.waitFor({ state: 'detached' });
  const removed = await page.evaluate(readEmptyContent);
  assert.deepEqual(errors, []);
  const data = { version, revision, initial, updated, removed, draft };
  writeFileSync(process.argv[2], JSON.stringify(data, null, 2) + '\n');
  console.log('Measured Empty slot content through override and removal in Ant Design React.');
}
finally {
  await browser.close();
}
