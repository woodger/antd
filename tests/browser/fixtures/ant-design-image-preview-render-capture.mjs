// Записывает рендер изображения, счётчика и панели из Ant Design React 6.6.8.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { runInContext } from 'node:vm';
import { chromium } from '@playwright/test';
import {
  observeGroupPreviewRenderer, observeSinglePreviewRenderer, previewRendererCopy,
  previewRendererFallback, previewRendererFirst, previewRendererInvalid, previewRendererOriginal,
  previewRendererSecond, previewRendererStyles, previewRendererViewport, routePreviewRendererImages
} from '../image/image-preview-render-driver.ts';
import {
  antDesignReactReference, createAntDesignReactServerContext, loadAntDesignReactScripts
} from './ant-design-react-source.mjs';

/** Измеряет вызовы рендеров на сервере при обоих начальных положениях viewer. */
function captureServer() {
  const context = createAntDesignReactServerContext();
  const rows = runInContext(`JSON.stringify([false, true].map(open => {
    const h = React.createElement;
    const calls = [];
    const imageRender = () => { calls.push('image'); return 'Authored viewer'; };
    const actionsRender = () => { calls.push('actions'); return 'Authored toolbar'; };
    const countRender = () => { calls.push('count'); return 'Authored counter'; };
    const single = h(antd.Image, { preview: { open, imageRender, actionsRender } });
    const group = h(antd.Image.PreviewGroup, { items: ['test.png'],
      preview: { open, imageRender, actionsRender, countRender } });
    const body = ReactDOMServer.renderToString(h(React.Fragment, null, single, group));
    return { open, calls, viewer: body.includes('role="dialog"'), authored: body.includes('Authored') };
  }))`, context);
  return JSON.parse(rows);
}

/** Монтирует те же сценарии, что и пакет Svelte, используя действительные React-элементы. */
async function mount(page, scripts, group) {
  await page.setContent('<main id="root"></main>');
  for (const content of scripts) {
    await page.addScriptTag({ content });
  }

  const version = await page.evaluate(({ group, first, second, original, clone, fallback, invalid, styles }) => {
    const { React, ReactDOM, antd } = window;
    const h = React.createElement;

    /** Даёт доступ к копиям оригинальных узлов и журналам вызовов через публичные props. */
    function Owner() {
      const [mode, setMode] = React.useState(group ? 'copy' : 'empty');
      const order = React.useRef(new Set());
      const events = React.useRef([]);
      const trace = React.useRef(null);

      function imageRender(node, info) {
        order.current.add('image');
        if (mode === 'hidden') return null;

        const view = h('output', { key: 'image-info', 'data-rendered-image-info': '', hidden: true },
          JSON.stringify({
            index: info.current ?? null, url: info.image.url?.split(/[/#]/).at(-1) ?? null,
            alt: info.image.alt, scale: info.transform.scale, rotate: info.transform.rotate
          }));
        if (mode === 'empty') return [0, view];

        const copy = React.cloneElement(node, {
          key: 'image',
          ...(group ? {} : { src: mode === 'fallback' ? invalid : clone, fallback }),
          className: `${node.props.className} authored-picture`,
          alt: 'Authored image',
          style: { ...node.props.style, outlineOffset: 4 },
          'data-viewer-copy': ''
        });
        return [copy, [false, view]];
      }

      function actionsRender(node, info) {
        order.current.add('actions');
        if (mode === 'hidden') return null;

        const copy = React.cloneElement(node, {
          key: 'toolbar',
          className: `${node.props.className} authored-toolbar`,
          style: { ...node.props.style, outlineOffset: 6 },
          'data-toolbar-copy': ''
        });
        const view = h('output', {
          key: 'action-info', 'data-rendered-action-info': '', hidden: true, 'data-current': info.current,
          'data-scale': info.transform.scale
        }, JSON.stringify({
          index: info.current, total: info.total, actions: Object.keys(info.actions),
          scale: info.transform.scale, imageAlt: info.image.alt
        }));
        const previous = info.icons.prevIcon ? React.cloneElement(info.icons.prevIcon, { key: 'prev' }) : null;
        const next = info.icons.nextIcon ? React.cloneElement(info.icons.nextIcon, { key: 'next' }) : null;
        const editor = h('input', {
          key: 'editor', 'data-viewer-editor': '', 'aria-label': 'Viewer draft', defaultValue: ''
        });
        return [copy, [previous, next, view, editor]];
      }

      function countRender(current, total) {
        order.current.add('count');
        return mode === 'hidden' ? 0 : [`Photo ${current} of ${total} `, [false, 0]];
      }

      function publishTrace() {
        trace.current.textContent = JSON.stringify({
          order: [...order.current], events: events.current.splice(0)
        });
        order.current.clear();
      }

      const preview = {
        alt: group ? 'Group viewer' : 'Single viewer', motionName: '', getContainer: false,
        scaleStep: 0.5, minScale: 1, maxScale: 1.5, imageRender, actionsRender,
        onTransform: ({ action, transform }) => events.current.push([action, transform.scale]),
        onOpenChange: (open, info) => events.current.push(['open', open, info?.current ?? -1])
      };
      const trigger = h('div', { id: 'viewer-trigger' }, h(antd.Image, {
        src: first, alt: 'Open viewer', width: 96, height: 64, styles,
        preview: group ? true : { ...preview, src: original }
      }));
      const thumbnail = group ? h(antd.Image.PreviewGroup, {
        items: [{ src: first, alt: 'First' }, { src: second, alt: 'Second' }],
        preview: { ...preview, countRender, onChange: (next, previous) =>
          events.current.push(['change', next, previous]) }, styles
      }, trigger) : trigger;
      return h('section', { id: 'viewer-render-fixture', 'data-mode': mode },
        h('select', { id: 'viewer-render-mode', 'aria-label': 'Viewer render mode', value: mode,
          onChange: event => setMode(event.target.value) },
        ...['empty', 'copy', 'fallback', 'hidden'].map(value =>
          h('option', { key: value, value }, value))),
        h('button', { type: 'button', 'data-read-viewer-trace': '', onClick: publishTrace },
          'Read viewer trace'),
        h('output', { ref: trace, 'data-viewer-trace': '', hidden: true }),
        thumbnail);
    }

    const root = ReactDOM.createRoot(document.getElementById('root'));
    ReactDOM.flushSync(() => root.render(h(Owner)));
    return antd.version;
  }, {
    group, first: previewRendererFirst, second: previewRendererSecond,
    original: previewRendererOriginal, clone: previewRendererCopy, fallback: previewRendererFallback,
    invalid: previewRendererInvalid, styles: previewRendererStyles
  });
  assert.equal(version, antDesignReactReference.version);
}

/** Проверяет работу без внешней сети и сохраняет диагностические сообщения Chromium. */
async function capture(browser, scripts, group) {
  const { locale, timeZone } = antDesignReactReference;
  const page = await browser.newPage({ viewport: previewRendererViewport, locale, timezoneId: timeZone });
  page.setDefaultTimeout(8000);
  const diagnostics = [];
  page.on('pageerror', error => diagnostics.push(error.message));
  page.on('console', message => {
    if (['warning', 'error'].includes(message.type())) diagnostics.push(message.text());
  });

  try {
    const requested = await routePreviewRendererImages(page);
    await mount(page, scripts, group);
    const observation = group
      ? await observeGroupPreviewRenderer(page)
      : await observeSinglePreviewRenderer(page, requested);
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
  const single = await capture(browser, scripts, false);
  const group = await capture(browser, scripts, true);
  assert.deepEqual(await capture(browser, scripts, false), single);
  assert.deepEqual(await capture(browser, scripts, true), group);
  const reference = { ...antDesignReactReference, viewport: previewRendererViewport,
    browser: browser.version(), repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, ssr, single, group }, null, 2) + '\n');
}
finally {
  await browser.close();
}
