// Captures Select placeholders and input attributes through the pinned React component.
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { readSelectPlaceholder } from '../select-placeholder-metrics.ts';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';

const profiles = [
  { id: 'single-element', content: 'element', interactive: true },
  { id: 'multiple-nodes', content: 'nodes', mode: 'multiple', interactive: true },
  { id: 'tags-nodes', content: 'nodes', mode: 'tags', interactive: true },
  { id: 'authored-input', content: 'element', authored: true },
  { id: 'zero', content: 'zero' },
  { id: 'text', content: 'text' }
];
const { version, revision } = antDesignReactReference;
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
  args: process.platform === 'linux' ? ['--enable-gpu', '--use-angle=vulkan'] : ['--enable-gpu']
});

try {
  const page = await browser.newPage({ locale: 'en-US', timezoneId: 'UTC' });
  await page.setContent('<!doctype html><html lang="en"><body><div id="placeholder-select"></div></body></html>');
  for (const content of loadAntDesignReactScripts()) {
    await page.addScriptTag({ content });
  }
  assert.equal(await page.evaluate(() => window.antd.version), version);

  const host = page.locator('#placeholder-select');
  const editor = host.getByRole('combobox');
  const cases = [];
  for (const profile of profiles) {
    const root = await host.evaluateHandle((element, profile) => {
      const { ConfigProvider, Select } = window.antd;
      const { createElement } = window.React;
      const marker = createElement('em', { key: 'hint', 'data-placeholder-marker': '' }, 'Choice');
      const contents = {
        element: marker,
        nodes: [0, ' ', [marker, false, '!']],
        zero: 0,
        text: 'Choose value'
      };
      const props = {
        placeholder: contents[profile.content],
        mode: profile.mode,
        options: [{ value: 'alpha', label: 'Alpha' }, { value: 'beta', label: 'Beta' }],
        showSearch: true,
        virtual: false,
        allowClear: { label: 'Clear choice' }
      };
      if (profile.authored) {
        props.components = { input: createElement('input') };
      }

      const root = window.ReactDOM.createRoot(element);
      const component = createElement(ConfigProvider, { theme: { token: { motion: false } } },
        createElement(Select, props));
      window.ReactDOM.flushSync(() => root.render(component));
      return root;
    }, profile);

    const initial = await host.evaluate(readSelectPlaceholder);
    const inputPlaceholder = await editor.getAttribute('placeholder');
    let interaction;
    if (profile.interactive) {
      await editor.fill('Al');
      const option = page.getByRole('option', { name: 'Alpha', exact: true });
      await option.waitFor({ state: 'visible' });
      const searched = await host.evaluate(readSelectPlaceholder);
      await option.click();
      const selected = await host.evaluate(readSelectPlaceholder);
      await host.locator('.ant-select-clear').click();
      const cleared = await host.evaluate(readSelectPlaceholder);
      interaction = { searched, selected, cleared };
    }
    await root.evaluate(root => root.unmount());
    await root.dispose();
    cases.push({ profile, initial, inputPlaceholder, interaction });
  }

  writeFileSync(process.argv[2], JSON.stringify({ version, revision, cases }, null, 2) + '\n');
  console.log(`Captured ${cases.length} React Select placeholder profiles.`);
}
finally {
  await browser.close();
}
