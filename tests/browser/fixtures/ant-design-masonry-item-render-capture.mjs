// Записывает рендер ячеек и раскладку из закреплённого Ant Design React 6.6.8.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { runInContext } from 'node:vm';
import { chromium } from '@playwright/test';
import {
  createMasonryRendererItems, masonryRendererStyle, masonryRendererViewport, masonryRendererWideKey,
  observeMasonryItemRenderer, readMasonryRendererMarkup
} from '../masonry/masonry-item-render-driver.ts';
import {
  antDesignReactReference, createAntDesignReactServerContext, loadAntDesignReactScripts
} from './ant-design-react-source.mjs';

/** Проверяет, что исходный серверный контейнер не подготавливает элементы. */
function captureServer() {
  const context = createAntDesignReactServerContext();
  const result = runInContext(`JSON.stringify((() => {
    const calls = [];
    const body = ReactDOMServer.renderToStaticMarkup(React.createElement(antd.Masonry, {
      items: [{ key: ${masonryRendererWideKey}n, data: 'Computed item content', children: null }],
      itemRender(info) { calls.push('render'); return info.data; },
      onLayoutChange() { calls.push('layout'); }
    }));
    return { calls, body };
  })())`, context);
  const { body, calls } = JSON.parse(result);
  return { calls, view: readMasonryRendererMarkup(body) };
}

/** Создаёт управляемые переходы с постоянными ссылками на данные и функции рендера. */
async function mount(page, scripts) {
  await page.setContent('<main id="mount"></main>');
  for (const content of scripts) {
    await page.addScriptTag({ content });
  }

  const version = await page.evaluate(({ initial, style }) => {
    const { React, ReactDOM, antd } = window;
    const h = React.createElement;
    const calls = [];
    const layouts = [];
    const Height = React.createContext(20);
    const theme = { token: { motion: false } };
    const editorStyle = { display: 'block', width: 140, height: 24, boxSizing: 'border-box' };

    /** Меняет размер вложенного узла без замены описания ячейки. */
    function Grow() {
      const height = React.useContext(Height);
      return h('div', { 'data-render-grow': '', style: { height } });
    }

    /** Фиксирует вычисленные индекс и колонку, включая первый проход до измерения. */
    function renderTile(info, renderer) {
      const { key, data, index, column, height } = info;
      const children = Object.hasOwn(info, 'children') ? String(info.children) : 'absent';
      const originalData = initial.some(item => item.data === data);
      calls.push([renderer, typeof key, String(key), data.id, index, column, height ?? null,
        children, originalData]);

      const label = `${renderer} ${data.label} ${index}:${column}`;
      if (data.id === 'editor') {
        const input = h('input', {
          key: 'editor', 'data-render-editor': '', defaultValue: 'Initial draft',
          'aria-label': 'Masonry rendered draft', style: editorStyle
        });
        return [label, [input, h(Grow, { key: 'grow' }), false]];
      }
      if (data.id === 'side') {
        return [label, [h('strong', { key: 'badge', 'data-render-side': '' }, ' badge'), null, 0]];
      }

      return renderer === 'alternate' ? 0 : label;
    }

    const baseRenderer = info => renderTile(info, 'base');
    const alternateRenderer = info => renderTile(info, 'alternate');

    /** Меняет геометрию или рендер отдельно, оставляя прежние записи в списке. */
    function Owner() {
      const [items, setItems] = React.useState(initial);
      const [height, setHeight] = React.useState(20);
      const [columns, setColumns] = React.useState(2);
      const [alternate, setAlternate] = React.useState(false);
      const report = React.useRef(null);

      const masonry = h(antd.Masonry, {
        items, columns, gutter: [12, 8], fresh: true, style,
        itemRender: alternate ? alternateRenderer : baseRenderer,
        onLayoutChange: records => layouts.push(records.map(item =>
          [typeof item.key, String(item.key), item.column, item.data.id]))
      });

      return h('section', { id: 'masonry-item-render' },
        h('button', { type: 'button', onClick: () => setHeight(64) }, 'Grow rendered cell'),
        h('button', { type: 'button', onClick: () => setColumns(1) }, 'Use one column'),
        h('button', { type: 'button', onClick() {
          const [editor, side, ...rest] = initial;
          setItems([side, editor, ...rest]);
        } }, 'Reorder rendered cells'),
        h('button', { type: 'button', onClick: () => setAlternate(true) }, 'Replace item renderer'),
        h('button', { type: 'button', onClick() {
          report.current.textContent = JSON.stringify({
            calls: calls.splice(0), layouts: layouts.splice(0)
          });
        } }, 'Read Masonry trace'),
        h('output', { ref: report, hidden: true }),
        h(antd.ConfigProvider, { theme }, h(Height.Provider, { value: height }, masonry)));
    }

    const root = ReactDOM.createRoot(document.getElementById('mount'));
    ReactDOM.flushSync(() => root.render(h(Owner)));
    return antd.version;
  }, { initial: createMasonryRendererItems(), style: masonryRendererStyle });
  assert.equal(version, antDesignReactReference.version);
}

/** Снимает публичные результаты и проверяет браузерные ошибки между переходами. */
async function captureBrowser(browser, scripts) {
  const { locale, timeZone } = antDesignReactReference;
  const page = await browser.newPage({ viewport: masonryRendererViewport, locale, timezoneId: timeZone });
  page.setDefaultTimeout(8000);
  const diagnostics = [];
  page.on('pageerror', error => diagnostics.push(error.message));
  page.on('console', message => {
    if (['warning', 'error'].includes(message.type())) diagnostics.push(message.text());
  });

  try {
    await mount(page, scripts);
    const observation = await observeMasonryItemRenderer(page);
    assert.deepEqual(diagnostics, []);
    return observation;
  }
  finally {
    await page.close();
  }
}

const output = process.argv[2];
assert.ok(output, 'Pass the output path');
const ssr = captureServer();
assert.deepEqual(captureServer(), ssr);
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const capture = await captureBrowser(browser, scripts);
  assert.deepEqual(await captureBrowser(browser, scripts), capture);

  const reference = { ...antDesignReactReference, viewport: masonryRendererViewport,
    browser: browser.version(), repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, ssr, browser: capture }, null, 2) + '\n');
}
finally {
  await browser.close();
}
