// Снимает результаты рендереров формы из опубликованных сборок React и Ant Design.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { runInContext } from 'node:vm';
import { chromium } from '@playwright/test';
import {
  formRenderProfiles, formRenderTheme, formRenderViewport, observeFormRenderer,
  observeFormItemRenderer, observeFormListRenderer, observeFormMarkRenderer
} from '../form/form-render-values-driver.ts';
import {
  antDesignReactReference, createAntDesignReactServerContext, loadAntDesignReactScripts
} from './ant-design-react-source.mjs';

/** Проверяет аргументы и содержимое четырёх рендереров при SSR без DOM. */
function captureServer() {
  const context = createAntDesignReactServerContext();
  const diagnostics = [];
  context.console = {
    ...console,
    error: message => diagnostics.push(String(message)),
    warn: message => diagnostics.push(String(message))
  };
  const result = runInContext(`(() => {
    const h = React.createElement;
    const { Form, Input } = antd;
    const calls = {};
    const initialValues = { note: 'Initial', flag: false, reserve: 0, rows: ['First'] };
    const body = ReactDOMServer.renderToString(h(Form, {
      layout: 'horizontal', initialValues,
      requiredMark(label, { required }) {
        calls.mark = { label, required };
        return [label, [false, 0, ' mark']];
      }
    }, (values, form) => {
      calls.form = { values, sameValues: values === form.getFieldsValue(true) };
      return [0, false,
        h(Form.Item, { key: 'label', name: 'note', label: 'Name:', required: true }, h(Input)),
        h(Form.Item, { key: 'item', noStyle: true, shouldUpdate: true }, model => {
          calls.item = model.getFieldsValue(true);
          return [false, [0, ' item']];
        }),
        h(Form.List, { key: 'list', name: 'rows' }, (fields, operation, meta) => {
          calls.list = { fields, operations: Object.keys(operation), meta };
          return [false, [0, ' list']];
        })
      ];
    }));
    const html = body.replace(/<!--[\\s\\S]*?-->/g, '');
    return JSON.stringify({ calls, content: ['Name0 mark', '0 item', '0 list'].map(part => html.includes(part)) });
  })()`, context);
  assert.deepEqual(diagnostics, []);
  return JSON.parse(result);
}

/** Подключает профиль к официальному Ant Design, используя публичные props и методы. */
async function mount(page, scripts, profile) {
  await page.setContent('<div id="root"></div>');
  for (const content of scripts) {
    await page.addScriptTag({ content });
  }

  const version = await page.evaluate(({ profile, theme }) => {
    const { React, ReactDOM, antd } = window;
    const { Form, Input, ConfigProvider } = antd;
    const h = React.createElement;
    const initialValues = { note: 'Initial', flag: false, reserve: 0 };
    const listValues = { rows: ['First', 'Second'] };

    /** Размещает кнопку вне формы, чтобы чтение операции не запускало submit. */
    function action(name, handler) {
      return h('button', { id: `render-${name}`, type: 'button', onClick: handler }, name);
    }

    /** Оставляет один и тот же нативный редактор внутри возвращаемой композиции. */
    function draft() {
      return h('input', { key: 'draft', id: 'render-draft', defaultValue: 'Draft' });
    }

    /** Объявляет обычное связанное поле с одинаковым идентификатором в профилях. */
    function editor(name = 'note') {
      return h(Form.Item, { key: 'editor', name }, h(Input, { id: 'render-editor' }));
    }

    /** Рендерит полный store, включая незарегистрированные значения. */
    function FormProfile() {
      const [form] = Form.useForm();
      const [empty, setEmpty] = React.useState(false);

      return h(React.Fragment, null,
        action('write', () => form.setFieldsValue({ note: 'Written', reserve: 4 })),
        action('empty', () => setEmpty(true)),
        action('restore', () => setEmpty(false)),
        h('div', { id: 'render-content' }, h(Form, { form, initialValues }, values =>
          empty ? null : [JSON.stringify(values), [false, 0, editor(), draft()]])));
    }

    /** Проверяет входные значения условного Form.Item на принятой записи. */
    function ItemProfile() {
      const [form] = Form.useForm();

      return h(React.Fragment, null,
        action('accept', () => form.setFieldsValue({ flag: true, reserve: 4 })),
        action('sibling', () => form.setFieldsValue({ note: 'Sibling write' })),
        action('reset-one', () => form.resetFields(['note'])),
        action('reset-all', () => form.resetFields()),
        h('div', { id: 'render-content' }, h(Form, { form, initialValues },
          editor(),
          h(Form.Item, {
            noStyle: true, shouldUpdate: (previous, current) => previous.flag !== current.flag
          }, model => {
            const values = model.getFieldsValue(true);
            const live = model.getFieldValue('note');
            return [JSON.stringify({ values, live }), [false, 0, draft()]];
          }),
          h(Form.Item, { noStyle: true, dependencies: ['note'] }, model =>
            ['Dependency:', String(model.getFieldValue('note'))]))));
    }

    /** Рендерит индексы, стабильные ключи и сообщения из реального Form.List. */
    function ListProfile() {
      const [form] = Form.useForm();
      const actions = React.useRef();

      return h(React.Fragment, null,
        action('add', () => actions.current.add('Inserted', 1)),
        action('move', () => actions.current.move(2, 0)),
        action('remove', () => actions.current.remove([1, 2])),
        action('messages', () => form.setFields([{
          name: 'rows', errors: ['List error'], warnings: ['List warning']
        }])),
        h('div', { id: 'render-content' }, h(Form, { form, initialValues: listValues },
          h(Form.List, { name: 'rows' }, (fields, operation, { errors, warnings }) => {
            actions.current = operation;
            const rows = fields.map(({ name, key }) => [name, key]);
            return [JSON.stringify({ rows, errors, warnings }), [false, 0, editor(0)]];
          }))));
    }

    /** Сравнивает контекстный маркер с нулём и пустым локальным результатом. */
    function MarkProfile() {
      const [mode, setMode] = React.useState('provider');
      const requiredMark = mode === 'provider' ? undefined : () => mode === 'zero' ? 0 : null;

      /** Возвращает исходный label, включая готовую подсказку, и свой маркер. */
      function mark(label, { required }) {
        const original = React.isValidElement(label)
          ? React.cloneElement(label, { key: 'label' }) : label;
        return [original, [false, 0, h('b', { key: 'mark' }, required ? 'Required' : 'Optional')]];
      }

      return h(ConfigProvider, { form: { requiredMark: mark } },
        action('zero', () => setMode('zero')),
        action('empty', () => setMode('empty')),
        action('restore', () => setMode('provider')),
        h('div', { id: 'render-content' }, h(Form, { layout: 'horizontal', requiredMark },
          h(Form.Item, { name: 'note', label: 'Name:', required: true },
            h(Input, { id: 'render-editor' })),
          h(Form.Item, { name: 'other', label: 'Other:', tooltip: 'Field explanation' }, h(Input)),
          h(Form.Item, { name: 'unlabelled', label: false }, h(Input, { 'aria-label': 'No label' })))));
    }

    const Fixture = { form: FormProfile, item: ItemProfile, list: ListProfile, mark: MarkProfile }[profile];
    const root = ReactDOM.createRoot(document.getElementById('root'));
    ReactDOM.flushSync(() => root.render(h(ConfigProvider, { theme }, h(Fixture))));
    return antd.version;
  }, { profile, theme: formRenderTheme });
  assert.equal(version, antDesignReactReference.version);
}

/** Снимает наблюдения в новом документе и проверяет реальные ошибки браузера. */
async function captureBrowser(browser, scripts, profile) {
  const { locale, timeZone } = antDesignReactReference;
  const page = await browser.newPage({ viewport: formRenderViewport, locale, timezoneId: timeZone });
  page.setDefaultTimeout(8000);
  const diagnostics = [];
  page.on('pageerror', error => diagnostics.push(error.message));
  page.on('console', message => {
    if (['warning', 'error'].includes(message.type())) diagnostics.push(message.text());
  });
  const observe = {
    form: observeFormRenderer, item: observeFormItemRenderer,
    list: observeFormListRenderer, mark: observeFormMarkRenderer
  }[profile];

  try {
    await mount(page, scripts, profile);
    const result = await observe(page);
    assert.deepEqual(diagnostics, [], profile);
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
  const profiles = {};
  for (const profile of formRenderProfiles) {
    const result = await captureBrowser(browser, scripts, profile);
    assert.deepEqual(await captureBrowser(browser, scripts, profile), result, profile);
    profiles[profile] = result;
  }
  const reference = { ...antDesignReactReference, viewport: formRenderViewport,
    browser: browser.version(), repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, ssr, profiles }, null, 2) + '\n');
}
finally {
  await browser.close();
}
