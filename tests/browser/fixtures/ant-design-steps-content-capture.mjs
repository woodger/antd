// Measures rich Steps and Timeline slots in the published Ant Design runtime.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { readStepsContent } from '../steps-content-metrics.ts';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';

/** Mounts both public item APIs with authored inline and block content. */
function renderProfile(target, profile) {
  const { React, ReactDOM, antd } = window;
  const h = React.createElement;

  /** Replaces the item arrays while the authored field remains at the same position. */
  function Fixture() {
    const [revision, setRevision] = React.useState(0);
    const fragment = (tag, name, props, children) => h(tag, {
      key: name, 'data-step-content-fragment': name, ...props
    }, children);
    const items = [
      {
        key: 'rich',
        title: [`Phase ${revision}: `, [0, false, fragment('strong', 'title', {}, 'Ready')], '!'],
        subTitle: ['State ', [0, null, fragment('em', 'subtitle', {}, 'queued')], '.'],
        content: [`Details ${revision}: `, [0,
          fragment('input', 'content', { 'aria-label': 'Step draft', defaultValue: 'initial draft' })
        ], 'end'],
        icon: [fragment('span', 'icon', {}, 'S'), [0, '+']]
      },
      { key: 'empty', title: 0, subTitle: false, content: '', icon: 0 },
      { key: 'missing', title: 'Missing content' }
    ];
    const control = profile === 'steps'
      ? h(antd.Steps, { items, responsive: false })
      : h(antd.Timeline, { items: items.map(({ subTitle: _subTitle, ...item }) => item) });
    return h(antd.ConfigProvider, { theme: { token: { motion: false } } },
      h('main', { 'data-step-content-fixture': profile, 'data-step-content-revision': revision },
        h('button', { type: 'button', onClick: () => setRevision(revision + 1) }, 'Update step content'),
        control));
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

  const cases = [];
  for (const profile of ['steps', 'timeline']) {
    const root = await page.locator('#root').evaluateHandle(renderProfile, profile);
    const initial = await page.evaluate(readStepsContent);
    assert.equal(initial.length, 3, profile);
    const editor = page.getByRole('textbox', { name: 'Step draft', exact: true });
    const original = await editor.elementHandle();
    await editor.fill('edited draft');
    await editor.evaluate(node => node.setSelectionRange(1, 5));
    await page.getByRole('button', { name: 'Update step content', exact: true }).dispatchEvent('click');
    await page.locator('[data-step-content-revision="1"]').waitFor();

    const updated = await page.evaluate(readStepsContent);
    const draft = await editor.evaluate((node, previous) => ({
      value: node.value,
      selection: [node.selectionStart, node.selectionEnd],
      focused: document.activeElement === node,
      retained: node === previous
    }), original);
    cases.push({ profile, initial, updated, draft });
    await root.evaluate(root => root.unmount());
    await root.dispose();
  }

  assert.deepEqual(errors, []);
  writeFileSync(process.argv[2], JSON.stringify({ version, revision, cases }, null, 2) + '\n');
  console.log(`Measured ${cases.length} rich content profiles before and after an owner update.`);
}
finally {
  await browser.close();
}
