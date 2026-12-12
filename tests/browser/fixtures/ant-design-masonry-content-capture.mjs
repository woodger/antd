// Records composed Masonry cells and fresh remeasurement in the published Ant Design runtime.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { observeMasonryContent } from '../masonry/masonry-content-driver.ts';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';

/** Supplies cell content whose width and height are independent of surrounding typography. */
function renderMasonry(target) {
  const { React, ReactDOM, antd } = window;
  const h = React.createElement;
  const Height = React.createContext(20);
  const editorStyle = {
    display: 'block',
    width: 140,
    height: 24,
    boxSizing: 'border-box'
  };
  const layoutStyle = {
    width: 360,
    fontSize: 16,
    lineHeight: '20px'
  };

  /** Changes height through context while the parent's items array stays fixed. */
  function GrowingContent() {
    const height = React.useContext(Height);

    return h('div', { 'data-masonry-fragment': 'grow', style: { height } });
  }

  /** Renders the fallback with the calculated column and the original item index. */
  function itemRender({ data, index, column }) {
    return h('span', { 'data-masonry-fragment': 'fallback' }, `${data} ${index}:${column}`);
  }

  /** Replaces item contents by key while the descendant remains editable. */
  function Fixture() {
    const [revision, setRevision] = React.useState(0);
    const [height, setHeight] = React.useState(20);
    const [layouts, setLayouts] = React.useState([]);
    const items = React.useMemo(() => [
      { key: 'editable', data: 'Editable fallback', column: 0, children: [`Item ${revision}: `, [0,
        h('strong', { key: 'label', 'data-masonry-fragment': 'label' }, ' editable'),
        h('input', { key: 'draft', 'data-masonry-fragment': 'draft',
          'aria-label': 'Masonry content draft', defaultValue: 'initial draft', style: editorStyle }),
        h(GrowingContent, { key: 'grow' }), false]] },
      { key: 'summary', data: 'Summary', column: 1, children: null },
      { key: 'next', data: 'Follower fallback', column: 0,
        children: h('span', { 'data-masonry-fragment': 'next' }, 'Next item') },
      { key: 'empty', data: 'Empty fallback', column: 1, children: [] },
      { key: 'zero', data: 'Zero fallback', column: 1, children: 0 }
    ], [revision]);

    /** Records the original children shape and calculated column emitted by Masonry. */
    function recordLayout(next) {
      const columns = next.map(item => [item.key, item.column, Array.isArray(item.children)]);
      setLayouts(previous => [...previous, columns]);
    }

    return h(antd.ConfigProvider, { theme: { token: { motion: false } } },
      h('main', { 'data-masonry-content-fixture': '' },
        h('button', { type: 'button', onClick: () => setRevision(1) }, 'Replace Masonry content'),
        h('button', { type: 'button', onClick: () => setHeight(64) }, 'Grow Masonry content'),
        h(Height.Provider, { value: height }, h(antd.Masonry, {
          items, itemRender, columns: 2, gutter: 12, fresh: true, style: layoutStyle,
          onLayoutChange: recordLayout
        })),
        h('output', { 'data-masonry-layout': '', hidden: true }, JSON.stringify(layouts))));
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
  await page.locator('#root').evaluateHandle(renderMasonry);

  const result = await observeMasonryContent(page);

  assert.deepEqual(errors, []);
  writeFileSync(process.argv[2], JSON.stringify({ version, revision, ...result }, null, 2) + '\n');
  console.log('Measured the composed Masonry cells and their positions before and after resizing.');
}
finally {
  await browser.close();
}
