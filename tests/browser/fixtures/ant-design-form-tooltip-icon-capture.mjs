// Снимает каскад иконок FormItem.tooltip и поведение открытой подсказки в React.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { runInContext } from 'node:vm';
import { chromium } from '@playwright/test';
import {
  formTooltipIconTheme, formTooltipIconViewport, observeFormTooltipIcon
} from '../form/form-tooltip-icon-driver.ts';
import {
  antDesignReactReference, createAntDesignReactServerContext, loadAntDesignReactScripts
} from './ant-design-react-source.mjs';

/** Читает содержимое иконки из SSR-разметки с настоящим приоритетом Form и ConfigProvider. */
function captureServer() {
  const context = createAntDesignReactServerContext();
  const diagnostics = [];
  context.console = {
    ...console,
    warn: message => diagnostics.push(String(message)),
    error: message => diagnostics.push(String(message))
  };
  const result = runInContext(`(() => {
    const h = React.createElement;
    const { Form, ConfigProvider, Input } = antd;
    const piece = name => h('b', { key: name, 'data-form-hint': name }, name);
    const compose = name => h(React.Fragment, null, [0, [false, piece(name)], '!']);
    const provider = { title: 'Provider details', icon: compose('provider'), children: compose('child') };
    const cases = [
      ['omitted'], ['provider', {}], ['form', {}, { icon: compose('form') }],
      ['field', { icon: compose('field') }], ['own-undefined', { icon: undefined }],
      ['null', { icon: null }], ['false', { icon: false }], ['zero', { icon: 0 }],
      ['empty-text', { icon: '' }], ['truthy-text', { icon: 'Text' }],
      ['truthy-number', { icon: 5 }], ['true', { icon: true }],
      ['empty-fragment', { icon: h(React.Fragment) }], ['empty-array', { icon: [] }],
      ['default', { icon: null, children: null }]
    ];
    return JSON.stringify(cases.map(([id, tooltip, formTooltip]) => {
      const component = h(ConfigProvider, { form: { tooltip: provider } },
        h(Form, { tooltip: formTooltip }, h(Form.Item, { name: 'name', label: 'Name', tooltip }, h(Input))));
      const markup = ReactDOMServer.renderToString(component);
      const content = markup.match(/<span[^>]*class="ant-form-item-tooltip[^>]*>([\\s\\S]*?)<\\/span>/)?.[1];
      const icon = content === undefined ? null : {
        text: content.replace(/<[^>]+>/g, '').trim(),
        parts: Array.from(content.matchAll(/data-form-hint="([^"]+)"/g), match => match[1]),
        glyph: content.includes('anticon-question-circle')
      };
      return { id, icon };
    }));
  })()`, context);
  assert.deepEqual(diagnostics, []);
  return JSON.parse(result);
}

/** Подключает настоящий Form.Item и переключает только публичные настройки tooltip. */
async function mount(page, scripts) {
  await page.setContent('<main id="root"></main>');
  for (const content of scripts) {
    await page.addScriptTag({ content });
  }

  const version = await page.evaluate(theme => {
    const { React, ReactDOM, antd } = window;
    const { Form, ConfigProvider, Input } = antd;
    const h = React.createElement;

    /** Возвращает один и тот же фрагмент с составным содержимым для выбранного уровня. */
    function compose(name) {
      return h(React.Fragment, null, [0, [false, h('b', {
        key: name, 'data-form-hint': name, 'aria-hidden': true
      }, name)], '!']);
    }

    const shared = compose('shared');
    const provider = {
      title: 'Provider details', icon: compose('provider'), children: compose('child'), trigger: 'click',
      getPopupContainer: node => node.ownerDocument.getElementById('form-icon-portal') ?? node.ownerDocument.body
    };
    const fragment = { title: 'Form details', icon: compose('form') };
    const local = {
      provider: {}, form: {}, restore: {},
      field: { title: 'Field details', icon: shared, children: shared },
      fallback: { title: 'Fallback details', icon: null, children: shared },
      empty: { title: 'Empty icon details', icon: h(React.Fragment) },
      standard: { title: 'Standard details', icon: 0, children: null },
      hidden: false
    };

    /** Обновляет входные props, сохраняя экземпляры формы и связанного поля. */
    function Fixture() {
      const [mode, setMode] = React.useState('provider');
      const actions = ['form', 'field', 'fallback', 'empty', 'standard', 'hidden', 'restore'];
      return h(ConfigProvider, { theme, form: { tooltip: provider } },
        ...actions.map(action => h('button', {
          key: action, id: `form-icon-${action}`, type: 'button', onClick: () => setMode(action)
        }, action)),
        h('button', { id: 'form-icon-before', type: 'button' }, 'Before field'),
        h('div', { id: 'form-icon-control' },
          h(Form, { initialValues: { name: 'Initial' }, tooltip: mode === 'form' ? fragment : undefined },
            h(Form.Item, { name: 'name', label: 'Name', tooltip: local[mode], htmlFor: 'form-icon-editor' },
              h(Input, { id: 'form-icon-editor' })))),
        h('div', { id: 'form-icon-portal' }));
    }

    const root = ReactDOM.createRoot(document.getElementById('root'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, formTooltipIconTheme);
  assert.equal(version, antDesignReactReference.version);
}

/** Выполняет сценарий в новом документе и проверяет реальную диагностику браузера. */
async function captureBrowser(browser, scripts) {
  const { locale, timeZone } = antDesignReactReference;
  const page = await browser.newPage({
    viewport: formTooltipIconViewport, locale, timezoneId: timeZone
  });
  page.setDefaultTimeout(8000);
  const diagnostics = [];
  page.on('pageerror', error => diagnostics.push(error.message));
  page.on('console', message => {
    if (['warning', 'error'].includes(message.type())) diagnostics.push(message.text());
  });

  try {
    await mount(page, scripts);
    const result = await observeFormTooltipIcon(page);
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
  const browserResult = await captureBrowser(browser, scripts);
  assert.deepEqual(await captureBrowser(browser, scripts), browserResult);
  const reference = { ...antDesignReactReference, viewport: formTooltipIconViewport,
    browser: browser.version(), repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, ssr, browser: browserResult }, null, 2) + '\n');
}
finally {
  await browser.close();
}
