// Снимает содержимое и поведение разделителей официального Input.OTP в React 6.6.8.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { runInContext } from 'node:vm';
import { chromium } from '@playwright/test';
import {
  observeOtpSeparators, otpSeparatorClasses, otpSeparatorProvider, otpSeparatorStyles,
  otpSeparatorViewport
} from '../input/input-otp-separator-driver.ts';
import {
  antDesignReactReference, createAntDesignReactServerContext, loadAntDesignReactScripts
} from './ant-design-react-source.mjs';

/** Проверяет состав промежутков и индексы функции в серверной разметке. */
function captureServer() {
  const context = createAntDesignReactServerContext();
  const diagnostics = [];
  context.console = {
    ...console,
    warn: message => diagnostics.push(String(message)),
    error: message => diagnostics.push(String(message))
  };
  const result = runInContext(`(() => {
    const { createElement: h } = React;
    const marker = h('b', { key: 'marker', 'data-gap-piece': 'static' }, 'Static');
    const cases = [
      ['omitted', 3, {}], ['undefined', 3, { separator: undefined }],
      ['null', 3, { separator: null }], ['false', 3, { separator: false }],
      ['empty-text', 3, { separator: '' }], ['true', 3, { separator: true }],
      ['zero', 3, { separator: 0 }], ['empty-array', 3, { separator: [] }],
      ['empty-children', 3, { separator: [false, [null, undefined, '']] }],
      ['element', 3, { separator: marker }],
      ['nested', 3, { separator: [false, [0, marker], ' /Static'] }],
      ['indexed', 5, {}], ['one-cell', 1, {}], ['zero-cells', 0, {}]
    ];

    return JSON.stringify(cases.map(([id, length, props]) => {
      const calls = [];
      if (['indexed', 'one-cell', 'zero-cells'].includes(id)) {
        props.separator = index => {
          calls.push(index);
          const part = h('b', { key: 'marker', 'data-gap-piece': index }, index);
          return [null, [false, [0, part]], [], false][index];
        };
      }
      const markup = ReactDOMServer.renderToString(h(antd.Input.OTP, { length, ...props }));
      const matches = markup.matchAll(/<span class="ant-otp-separator"[^>]*>(.*?)<\\/span>/gs);
      const separators = Array.from(matches, match => match[1].replace(/<!--[\\s\\S]*?-->/g, ''));
      return { id, length, calls, separators };
    }));
  })()`, context);
  assert.deepEqual(diagnostics, []);
  return JSON.parse(result);
}

/** Подключает реальные OTP и ConfigProvider с переключаемым разделителем. */
async function mount(page, scripts) {
  await page.setContent('<main id="root"></main>');
  for (const content of scripts) {
    await page.addScriptTag({ content });
  }

  const version = await page.evaluate(({ otp, classNames, styles }) => {
    const { React, ReactDOM, antd } = window;
    const h = React.createElement;

    /** Даёт каждой части устойчивый ключ и показывает индекс, полученный от OTP. */
    function piece(index) {
      return h('b', { key: 'piece', 'data-gap-piece': index }, index);
    }

    /** Моделирует смену содержимого и длины в обычном владельце OTP. */
    function Fixture() {
      const [length, setLength] = React.useState(4);
      const [mode, setMode] = React.useState('all');
      const [revision, setRevision] = React.useState(0);
      const [events, setEvents] = React.useState([]);

      /** Возвращает вложенные фрагменты вместе с живым состоянием нативного поля. */
      function composed(index) {
        const draft = h('input', { key: 'draft', 'data-gap-draft': index,
          'aria-label': `Gap draft ${index}`, defaultValue: 'Draft' });
        return [0, [false, undefined, draft, piece(index)], ` /${revision}`];
      }

      /** Выбирает исходный слот для каждого промежутка, включая пустые обёртки. */
      function indexed(index) {
        if (index === 1) return composed(index);
        return index === 2 ? [] : null;
      }

      /** Меняет только props OTP; dispatchEvent сохраняет фокус внутри кода. */
      function button(name, onClick) {
        return h('button', { id: `separator-${name}`, type: 'button', onClick }, name);
      }

      const separators = { all: composed, indexed, rich: piece, omit: false,
        static: [0, [false, piece('static')], ' /Static'] };
      return h(React.Fragment, null,
        button('refresh', () => setRevision(value => value + 1)),
        button('indexed', () => setMode('indexed')),
        button('shorten', () => setLength(2)),
        button('grow', () => setLength(4)),
        button('rich', () => setMode('rich')),
        button('omit', () => setMode('omit')),
        button('restore', () => setMode('static')),
        h(antd.ConfigProvider, { otp }, h(antd.Input.OTP, {
          id: 'separator-otp', 'aria-label': 'Separator code', length, defaultValue: '12',
          classNames, styles, separator: separators[mode],
          onInput: cells => setEvents(log => [...log, ['input', cells]]),
          onChange: code => setEvents(log => [...log, ['change', code]])
        })),
        h('output', { id: 'separator-events', hidden: true }, JSON.stringify(events)));
    }

    const root = ReactDOM.createRoot(document.getElementById('root'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, { otp: otpSeparatorProvider, classNames: otpSeparatorClasses, styles: otpSeparatorStyles });
  assert.equal(version, antDesignReactReference.version);
}

/** Запускает тот же браузерный сценарий в новом документе и проверяет диагностику. */
async function captureBrowser(browser, scripts) {
  const { locale, timeZone } = antDesignReactReference;
  const page = await browser.newPage({ viewport: otpSeparatorViewport, locale, timezoneId: timeZone });
  page.setDefaultTimeout(8000);
  const diagnostics = [];
  page.on('pageerror', error => diagnostics.push(error.message));
  page.on('console', message => {
    if (['warning', 'error'].includes(message.type())) diagnostics.push(message.text());
  });

  try {
    await mount(page, scripts);
    const result = await observeOtpSeparators(page);
    assert.deepEqual(diagnostics, []);
    return result;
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
  const transitions = await captureBrowser(browser, scripts);
  assert.deepEqual(await captureBrowser(browser, scripts), transitions);
  const reference = { ...antDesignReactReference, viewport: otpSeparatorViewport,
    browser: browser.version(), repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, ssr, transitions }, null, 2) + '\n');
}
finally {
  await browser.close();
}
