// Measures the lifetime of the inline Steps tooltip under Ant Design React.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';

/** Mounts the real inline Steps component with separate content in the row and its tooltip. */
function renderInlineSteps(target) {
  const { React, ReactDOM, antd } = window;
  const h = React.createElement;
  const field = h('input', {
    'data-step-tooltip-draft': '', 'aria-label': 'Inline draft', defaultValue: 'initial draft'
  });
  const items = [{ title: 'Inline stage', content: field }];
  const root = ReactDOM.createRoot(target);
  ReactDOM.flushSync(() => root.render(h(antd.ConfigProvider, { theme: { token: { motion: false } } },
    h(antd.Steps, { type: 'inline', responsive: false, items }),
    h('button', { type: 'button', style: { marginTop: 160 } }, 'Outside step'))));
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
  const root = await page.locator('#root').evaluateHandle(renderInlineSteps);
  const trigger = page.locator('.ant-steps-item-header');
  const rowField = page.locator('.ant-steps-item-content [data-step-tooltip-draft]');
  const tooltipField = page.locator('[role="tooltip"] [data-step-tooltip-draft]');
  const outside = page.getByRole('button', { name: 'Outside step', exact: true });
  const rowOriginal = await rowField.elementHandle();
  const beforeOpen = await tooltipField.count();

  await trigger.hover();
  await tooltipField.waitFor();
  const first = await tooltipField.elementHandle();
  const firstDraft = await tooltipField.inputValue();
  await tooltipField.fill('edited tooltip draft');

  await outside.focus();
  await outside.hover();
  await tooltipField.waitFor({ state: 'detached' });
  const afterClose = await tooltipField.count();

  await trigger.hover();
  await tooltipField.waitFor();
  const reopenedDraft = await tooltipField.inputValue();
  const recreated = await tooltipField.evaluate((node, previous) => node !== previous, first);
  const retainedRow = await rowField.evaluate((node, previous) => node === previous, rowOriginal);

  assert.deepEqual(errors, []);
  await root.evaluate(root => root.unmount());
  await root.dispose();
  const states = { beforeOpen, firstDraft, afterClose, reopenedDraft, recreated, retainedRow };
  writeFileSync(process.argv[2], JSON.stringify({ version, revision, states }, null, 2) + '\n');
  console.log('Measured the inline Steps tooltip before open, after close, and on reopening.');
}
finally {
  await browser.close();
}
