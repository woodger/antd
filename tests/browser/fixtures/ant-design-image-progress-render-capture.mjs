// Записывает результаты рендера Progress из закреплённого Ant Design React.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { runInContext } from 'node:vm';
import { chromium } from '@playwright/test';
import {
  imageProgressModes, imageProgressPercents, imageProgressStyles, imageProgressSource,
  imageProgressViewport, observeImageProgressRenderer, readImageProgressRenderMarkup,
  routeImageProgressSource
} from '../image/image-progress-render-driver.ts';
import {
  antDesignReactReference, createAntDesignReactServerContext, loadAntDesignReactScripts
} from './ant-design-react-source.mjs';

/** Использует исходную полосу и копию с заменённым style, сохраняя авторский редактор. */
function renderProgress(React, rail, percent, calls, hidden) {
  const railClass = rail?.props.className ?? null;
  calls.push(['render', percent, railClass]);
  if (hidden) return null;

  const original = rail ? React.cloneElement(rail, { key: 'rail' }) : null;
  const clone = rail && percent === 100 ? React.cloneElement(rail, {
    key: 'clone',
    className: `${railClass} test-progress-clone`,
    'data-progress-clone': '',
    style: {
      height: 11,
      '--progress-percent': '44%'
    },
    children: 'Copy'
  }) : null;
  const editor = React.createElement('input', {
    key: 'editor', 'data-progress-editor': '', 'aria-label': 'Progress draft', defaultValue: 'Draft'
  });
  return [original, [clone, editor], `Rendered progress ${percent}%`, 0];
}

/** Снимает SSR до каких-либо запросов и проверяет вызовы при разных состояниях. */
function captureServer() {
  const context = createAntDesignReactServerContext();
  context.progressPercents = imageProgressPercents;
  const views = runInContext(`(() => {
    const renderProgress = (${renderProgress.toString()});
    const modes = ['rounded', 'busy', 'zero', 'hidden'];
    return JSON.stringify(modes.map(mode => {
      const percent = progressPercents[mode];
      const calls = [];
      const body = ReactDOMServer.renderToString(React.createElement(antd.Image, {
        styles: ${JSON.stringify(imageProgressStyles)},
        src: ${JSON.stringify(imageProgressSource)},
        placeholder: { progress: { percent, render(rail, value) {
          return renderProgress(React, rail, value, calls, mode === 'hidden');
        } } }
      }));
      return [mode, calls, body];
    }));
  })()`, context);
  return Object.fromEntries(JSON.parse(views).map(([mode, calls, body]) => [
    mode, { calls, view: readImageProgressRenderMarkup(body) }
  ]));
}

/** Проверяет вложенные classNames на том же серверном входе отдельно от сравнения рендера. */
function captureProgressClassNames() {
  const context = createAntDesignReactServerContext();
  const body = runInContext(`ReactDOMServer.renderToString(React.createElement(antd.Image, {
    placeholder: { progress: { percent: 33 } },
    classNames: { placeholder: { progress: {
      root: 'authored-progress-root', content: 'authored-progress-content', rail: 'authored-progress-rail'
    } } }
  }))`, context);
  return {
    root: body.includes('authored-progress-root'),
    content: body.includes('authored-progress-content'),
    rail: body.includes('authored-progress-rail')
  };
}

/** Монтирует Image с теми же публичными настройками, что использует сценарий Svelte. */
async function mount(page, scripts) {
  await page.setContent('<main id="root"></main>');
  for (const content of scripts) {
    await page.addScriptTag({ content });
  }
  await page.addScriptTag({ content: `globalThis.renderImageProgress = (${renderProgress.toString()});` });

  const version = await page.evaluate(({ source, modes, values, styles }) => {
    const { React, ReactDOM, antd, renderImageProgress } = window;
    const h = React.createElement;

    /** Переключает входные данные без пересоздания Image. */
    function Owner() {
      const [mode, setMode] = React.useState('rounded');
      const [loaded, setLoaded] = React.useState(false);
      const calls = React.useRef([]);
      const trace = React.useRef(null);
      const progress = mode === 'resumed' ? false : {
        percent: values[mode], render(rail, percent) {
          return renderImageProgress(React, rail, percent, calls.current, mode === 'hidden');
        }
      };

      return h('section', { id: 'computed-image-progress', 'data-mode': mode, 'data-loaded': loaded },
        h('select', { 'aria-label': 'Image loading stage', value: mode,
          onChange: event => setMode(event.target.value) },
        ...modes.map(next => h('option', { key: next, value: next }, next))),
        h('button', { type: 'button', onClick() {
          trace.current.textContent = JSON.stringify(calls.current.splice(0));
        } }, 'Read progress render trace'),
        h('output', { ref: trace, 'data-progress-trace': '', hidden: true }),
        h(antd.Image, {
          styles, src: source, alt: 'Prepared image', width: 200, height: 100,
          prefixCls: mode === 'clamped' ? 'picture' : undefined,
          placeholder: { progress },
          onLoad() {
            calls.current.push(['load']);
            setLoaded(true);
          }
        }));
    }

    const root = ReactDOM.createRoot(document.getElementById('root'));
    ReactDOM.flushSync(() => root.render(h(Owner)));
    return antd.version;
  }, {
    source: imageProgressSource, modes: imageProgressModes, values: imageProgressPercents,
    styles: imageProgressStyles
  });
  assert.equal(version, antDesignReactReference.version);
}

/** Повторяет один сценарий в чистой вкладке и проверяет диагностику. */
async function captureBrowser(browser, scripts) {
  const { locale, timeZone } = antDesignReactReference;
  const page = await browser.newPage({ viewport: imageProgressViewport, locale, timezoneId: timeZone });
  page.setDefaultTimeout(8000);
  const diagnostics = [];
  page.on('pageerror', error => diagnostics.push(error.message));
  page.on('console', message => {
    if (['warning', 'error'].includes(message.type())) diagnostics.push(message.text());
  });

  try {
    const requested = await routeImageProgressSource(page);
    await mount(page, scripts);
    const frames = await observeImageProgressRenderer(page, requested);
    assert.deepEqual(diagnostics, []);
    return frames;
  }
  finally {
    await page.close();
  }
}

const output = process.argv[2];
assert.ok(output, 'Pass the output path');
const ssr = captureServer();
assert.deepEqual(captureServer(), ssr);
const progressClassNames = captureProgressClassNames();
assert.deepEqual(captureProgressClassNames(), progressClassNames);
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const frames = await captureBrowser(browser, scripts);
  assert.deepEqual(await captureBrowser(browser, scripts), frames);
  const reference = { ...antDesignReactReference, viewport: imageProgressViewport,
    browser: browser.version(), repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, ssr, progressClassNames, frames }, null, 2) + '\n');
}
finally {
  await browser.close();
}
