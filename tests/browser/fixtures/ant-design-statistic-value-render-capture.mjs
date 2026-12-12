// Записывает Statistic из проверенных сборок Ant Design React 6.6.8 и ReactDOM.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { runInContext } from 'node:vm';
import { chromium } from '@playwright/test';
import {
  observeStatisticValue, readStatisticValueMarkup, statisticValueInputs, statisticValueModes,
  statisticValuePrefixes, statisticValueViewport
} from '../statistic/statistic-value-render-driver.ts';
import {
  antDesignReactReference, createAntDesignReactServerContext, loadAntDesignReactScripts
} from './ant-design-react-source.mjs';

/** Возвращает данные и новый StatisticNumber через исходный ReactNode. */
function renderStatisticValue(React, mode, origin) {
  if (mode === 'zero') return 0;
  if (mode === 'null') return null;
  if (mode === 'false') return false;
  if (mode === 'empty-text') return '';
  if (mode === 'empty') return [];
  if (mode === 'double') {
    return [React.cloneElement(origin, { key: 'first' }),
      [0, React.cloneElement(origin, { key: 'second' })]];
  }
  if (mode === 'clone') {
    const mark = React.createElement('em', { key: 'badge', 'data-renderer-mark': '' }, 'Copy');
    const clone = React.cloneElement(origin, {
      key: 'copy', value: '12000.039', formatter: undefined, precision: 2,
      decimalSeparator: ':', groupSeparator: '_', prefixCls: 'copy-number',
      className: 'authored-copy', style: { outlineOffset: 4 }
    });
    return [mark, [React.cloneElement(origin, { key: 'original' }), clone, false, 0]];
  }

  return origin;
}

/** Читает аргументы до монтирования StatisticNumber. */
function renderTrace(origin) {
  const { value, precision, decimalSeparator, groupSeparator, prefixCls, className, style }
    = origin.props;
  return ['render', value, precision, decimalSeparator, groupSeparator, prefixCls, className,
    style?.outlineOffset];
}

/** Сверяет ленивую работу форматтера до и после скрытия содержимого. */
function captureServer() {
  const context = createAntDesignReactServerContext();
  const rendered = runInContext(`
    const h = React.createElement;
    const renderStatisticValue = (${renderStatisticValue.toString()});
    const renderTrace = (${renderTrace.toString()});
    const modes = ${JSON.stringify([...statisticValueModes, 'false', 'empty-text'])};

    JSON.stringify([false, true].flatMap(loading => modes.map(mode => {
      const trace = [];
      const body = ReactDOMServer.renderToStaticMarkup(h(antd.Statistic, {
        loading,
        value: ${JSON.stringify(statisticValueInputs[0])},
        precision: 3,
        prefixCls: ${JSON.stringify(statisticValuePrefixes[0])},
        decimalSeparator: ',',
        groupSeparator: ' ',
        prefix: '[',
        suffix: ']',
        title: h(function Title() {
          trace.push(['title']);
          return h('span', null, 'Metric');
        }),
        classNames: { content: 'rendered-content', value: 'authored-value' },
        styles: { value: { outlineOffset: 2 } },
        formatter(input) {
          trace.push(['format', input]);
          return 'N(' + input + ')';
        },
        valueRender(origin) {
          trace.push(renderTrace(origin));
          return renderStatisticValue(React, mode, origin);
        }
      }));
      return { mode, loading, trace, body };
    })));
  `, context);
  return JSON.parse(rendered).map(({ mode, loading, trace, body }) => ({
    mode, loading, trace, view: readStatisticValueMarkup(body)
  }));
}

/** Управляет входными данными без пересоздания корневого Statistic. */
async function mount(page, scripts) {
  await page.setContent('<main id="mount"></main>');
  for (const content of scripts) {
    await page.addScriptTag({ content });
  }
  await page.addScriptTag({ content: `globalThis.statisticRenderProbe = {
    value: (${renderStatisticValue.toString()}), trace: (${renderTrace.toString()})
  };` });

  const version = await page.evaluate(({ modes, inputs, prefixes }) => {
    const { React, ReactDOM, antd, statisticRenderProbe } = window;
    const h = React.createElement;
    const theme = { token: { motion: false } };
    const trace = [];

    /** Отдаёт журнал вне состояния React, чтобы чтение не вызывало новый рендер. */
    function Owner() {
      const [mode, setMode] = React.useState('origin');
      const [step, setStep] = React.useState(0);
      const [loading, setLoading] = React.useState(false);
      const report = React.useRef(null);
      const prefixCls = prefixes[step < 2 ? 0 : 1];
      const value = inputs[step];
      const metric = h(antd.Statistic, {
        value, loading, prefixCls, precision: 3, decimalSeparator: ',', groupSeparator: ' ',
        title: h('input', { 'data-title-editor': '', 'aria-label': 'Metric label',
          defaultValue: 'Initial metric' }),
        prefix: '[', suffix: ']',
        classNames: { root: 'runtime-statistic', value: 'authored-value', content: 'rendered-content' },
        styles: { value: { outlineOffset: 2 } },
        formatter(input) {
          trace.push(['format', input]);
          return `N(${input})`;
        },
        valueRender(origin) {
          trace.push(statisticRenderProbe.trace(origin));
          return statisticRenderProbe.value(React, mode, origin);
        }
      });

      return h('section', { id: 'statistic-value-render', 'data-sample-prefix': prefixCls },
        h('label', { htmlFor: 'statistic-value-mode' }, 'Value renderer'),
        h('select', { id: 'statistic-value-mode', value: mode,
          onChange: event => setMode(event.currentTarget.value) }, modes.map(choice =>
          h('option', { key: choice, value: choice }, choice))),
        h('button', { type: 'button', onClick: () => setStep(step => Math.min(step + 1, 2)) },
          'Change metric'),
        h('button', { type: 'button', onClick: () => setLoading(value => !value) }, 'Toggle loading'),
        h('button', { type: 'button', onClick() {
          report.current.textContent = JSON.stringify(trace.splice(0));
        } }, 'Read render trace'),
        h('output', { ref: report }),
        h(antd.ConfigProvider, { direction: 'rtl', theme }, metric));
    }

    const root = ReactDOM.createRoot(document.getElementById('mount'));
    ReactDOM.flushSync(() => root.render(h(Owner)));
    return antd.version;
  }, { modes: statisticValueModes, inputs: statisticValueInputs, prefixes: statisticValuePrefixes });
  assert.equal(version, antDesignReactReference.version);
}

/** Сверяет пользовательский сценарий в чистой странице и проверяет консоль. */
async function captureBrowser(browser, scripts) {
  const { locale, timeZone } = antDesignReactReference;
  const page = await browser.newPage({ viewport: statisticValueViewport, locale, timezoneId: timeZone });
  page.setDefaultTimeout(8000);
  const diagnostics = [];
  page.on('pageerror', error => diagnostics.push(error.message));
  page.on('console', message => {
    if (['warning', 'error'].includes(message.type())) diagnostics.push(message.text());
  });

  try {
    await mount(page, scripts);
    const observation = await observeStatisticValue(page);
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

  const reference = { ...antDesignReactReference, viewport: statisticValueViewport,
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
