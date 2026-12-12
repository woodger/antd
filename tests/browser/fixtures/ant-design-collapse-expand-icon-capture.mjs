// Записывает результаты expandIcon из закреплённого Ant Design React 6.6.8.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { runInContext } from 'node:vm';
import { chromium } from '@playwright/test';
import {
  collapseIconModes, collapseIconPlainResults, collapseIconPrefix, collapseIconTags,
  collapseIconViewport, observeCollapseExpandIcon, readCollapseIconMarkup
} from '../collapse/collapse-expand-icon-driver.ts';
import {
  antDesignReactReference, createAntDesignReactServerContext, loadAntDesignReactScripts
} from './ant-design-react-source.mjs';

/** Снимает порядок вызовов и наличие обёртки для простых значений и авторских корней. */
function captureServer() {
  const context = createAntDesignReactServerContext();
  const result = runInContext(`
    const h = React.createElement;
    const tags = ${JSON.stringify(collapseIconTags)};
    const values = { undefined, ...${JSON.stringify(collapseIconPlainResults)} };
    for (const tag of tags) {
      const attributes = { className: 'authored-glyph', 'data-authored-icon': 'ssr' };
      values[tag] = tag === 'img' ? h('img', { ...attributes, src: 'sample.png', alt: 'Mark' })
        : h(tag, attributes, 'Mark');
    }

    JSON.stringify(Object.entries(values).map(([mode, value]) => {
      const calls = [];
      const markup = ReactDOMServer.renderToStaticMarkup(h(antd.Collapse, {
        prefixCls: ${JSON.stringify(collapseIconPrefix)},
        defaultActiveKey: ['a'],
        items: [
          { key: 'a', label: 'Alpha', children: 'Body', collapsible: 'icon' },
          { key: 'b', label: 'Beta', showArrow: false }
        ],
        expandIcon(info) {
          calls.push([info.panelKey, info.header, info.isActive, info.collapsible ?? null,
            info.showArrow ?? null, info.prefixCls, typeof info.onItemClick]);
          return value;
        }
      }));
      return { mode, calls, markup };
    }));
  `, context);
  return JSON.parse(result).map(({ mode, calls, markup }) => ({
    mode, calls, view: readCollapseIconMarkup(markup)
  }));
}

/** Монтирует пользовательский рендер, наследование и управляемое раскрытие. */
async function mount(page, scripts) {
  await page.setContent('<main id="mount"></main>');
  for (const content of scripts) {
    await page.addScriptTag({ content });
  }

  const version = await page.evaluate(({ modes, initialPrefix }) => {
    const { React, ReactDOM, antd } = window;
    const h = React.createElement;
    const theme = { token: { motion: false } };

    /** Рендер из ConfigProvider оставляет свой HTML-тег при раскрытии. */
    function inherited(info) {
      return h('em', { className: 'authored-glyph', 'data-authored-icon': 'context',
        style: { lineHeight: 1 } },
        info.isActive ? 'Open' : 'Closed');
    }

    /** Переключает рендеры без пересоздания экземпляра Collapse. */
    function Owner() {
      const [mode, setMode] = React.useState('context');
      const [prefix, setPrefix] = React.useState(initialPrefix);
      const [keys, setKeys] = React.useState([]);
      const [events, setEvents] = React.useState([]);
      const record = entry => setEvents(previous => [...previous, entry]);

      /** Сохраняет авторский обработчик, root и атрибуты DOM. */
      function expandIcon(info) {
        const label = info.isActive ? 'Open' : 'Closed';
        if (mode === 'zero') return 0;
        if (mode === 'array') return [];
        if (mode === 'svg') {
          return h('svg', { className: 'authored-glyph', 'data-authored-icon': 'svg',
            viewBox: '0 0 12 12', width: 12, height: 12, 'aria-label': label });
        }

        return h('button', {
          type: 'button', className: 'authored-glyph', 'data-authored-icon': 'button',
          'aria-label': 'Authored arrow', id: info.panelKey === 'details' ? 'authored-arrow' : undefined,
          disabled: mode === 'disabled', style: { marginInlineEnd: 3 },
          onClick: event => {
            record(`author:${event.currentTarget.tagName}`);
            if (mode === 'stop') event.stopPropagation();
          }
        }, label);
      }

      const items = [
        { key: 'details', className: 'collapse-icon-primary', label: 'Details', children: 'Panel body',
          collapsible: 'header', onItemClick: key => record(`item:${key}`) },
        { key: 'hidden', className: 'collapse-icon-hidden', label: 'No arrow', showArrow: false }
      ];
      return h('section', { id: 'collapse-expand-icon', 'data-sample-prefix': prefix },
        h('label', { htmlFor: 'collapse-icon-mode' }, 'Icon renderer'),
        h('select', { id: 'collapse-icon-mode', value: mode,
          onChange: event => setMode(event.currentTarget.value) }, modes.map(value =>
          h('option', { key: value, value }, value))),
        h('button', { type: 'button', onClick: () => setPrefix('changed-collapse') }, 'Switch prefix'),
        h(antd.ConfigProvider, { theme, direction: 'rtl', collapse: { expandIcon: inherited } },
          h(antd.Collapse, { prefixCls: prefix, items, activeKey: keys,
            expandIcon: mode === 'context' ? undefined : expandIcon,
            onChange(next) {
              setKeys(next);
              record(`change:${next.join(',')}`);
            } })),
        h('output', null, JSON.stringify(events)));
    }

    const root = ReactDOM.createRoot(document.getElementById('mount'));
    ReactDOM.flushSync(() => root.render(h(Owner)));
    return antd.version;
  }, { modes: collapseIconModes, initialPrefix: collapseIconPrefix });
  assert.equal(version, antDesignReactReference.version);
}

/** Сверяет сценарий в чистом браузере и отдельно отмечает нативное нажатие Enter. */
async function captureBrowser(browser, scripts) {
  const { locale, timeZone } = antDesignReactReference;
  const page = await browser.newPage({ viewport: collapseIconViewport, locale, timezoneId: timeZone });
  page.setDefaultTimeout(8000);
  const diagnostics = [];
  page.on('pageerror', error => diagnostics.push(error.message));
  page.on('console', message => {
    if (['warning', 'error'].includes(message.type())) diagnostics.push(message.text());
  });

  try {
    await mount(page, scripts);
    const frames = await observeCollapseExpandIcon(page);
    await page.locator('#collapse-icon-mode').selectOption('button');
    const icon = page.locator('.collapse-icon-primary [data-authored-icon]');
    await icon.press('Enter');
    const output = await page.locator('#collapse-expand-icon output').textContent();
    const enterEvents = JSON.parse(output ?? '[]').slice(frames.at(-1).events.length);
    assert.deepEqual(diagnostics, []);
    return { frames, enterEvents };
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

  const reference = { ...antDesignReactReference, viewport: collapseIconViewport,
    browser: browser.version(), repeat: 2 };
  const header = JSON.stringify(reference, null, 2).replaceAll('\n', '\n  ');
  const cases = ssr.map(sample => '    ' + JSON.stringify(sample)).join(',\n');
  const browserRecord = JSON.stringify(capture, null, 2).replaceAll('\n', '\n  ');
  writeFileSync(output, `{
  "reference": ${header},
  "ssr": [
${cases}
  ],
  "browser": ${browserRecord}
}\n`);
}
finally {
  await browser.close();
}
