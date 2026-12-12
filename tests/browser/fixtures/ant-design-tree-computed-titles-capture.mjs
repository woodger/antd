// Снимает вычисленные заголовки и подписи выбора в официальном Ant Design.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { runInContext } from 'node:vm';
import { chromium } from '@playwright/test';
import {
  computedTitleProfiles, computedTitleViewport, readComputedTitleMarkup
} from '../tree/tree-computed-titles-data.ts';
import { observeComputedSelection, observeComputedTree } from '../tree/tree-computed-titles-driver.ts';
import {
  antDesignReactReference, createAntDesignReactServerContext, loadAntDesignReactScripts
} from './ant-design-react-source.mjs';

/** Готовит одинаковые исходные записи для SSR и браузера. */
function makeData(profile, revision) {
  /** Готовит запись с пользовательскими полями и устойчивым ключом теста. */
  function entry(code, kind) {
    return {
      code, caption: `Raw ${kind}`, payload: { kind, revision }, 'data-computed-node': kind
    };
  }

  const nodes = [
    entry(0, 'zero'),
    { ...entry('rich', 'rich'), rows: [entry('nil', 'nil')] },
    entry('blank', 'blank'),
    entry('false', 'false'),
    entry('absent', 'absent')
  ];
  if (profile === 'tree') {
    nodes.push({ ...entry('own', 'own'), caption: node => `Own ${node.code}` });
  }
  return nodes;
}

/** Подключает вычислители и сериализацию публичных событий. */
function makeProps(React, profile, data, allTags, notify, incomplete) {
  const h = React.createElement;

  /** Отличает авторский элемент от пустых и скалярных результатов. */
  function label(content) {
    if (content === undefined) return { kind: 'undefined' };
    if (React.isValidElement(content)) return { kind: 'glyph' };
    return Array.isArray(content) ? content.map(label) : content;
  }

  /** Сохраняет исходные подписи onChange, включая labelInValue. */
  function value(input) {
    if (input == null || typeof input !== 'object') return input ?? null;
    if (Array.isArray(input)) return input.map(value);
    return { value: input.value, label: label(input.label) };
  }

  /** Регистрирует промежуточную запись Source до разрешения полного узла. */
  function title(node) {
    if (!node?.payload) {
      incomplete.add(node?.value ?? null);
      return undefined;
    }

    const { kind, revision } = node.payload;
    switch (kind) {
      case 'zero': return revision === 1 ? 0 : 7;
      case 'rich': {
        const glyph = h('em', { key: 'glyph', 'data-computed-glyph': String(revision) }, 'Glyph');
        return [`Rich ${revision} `, [false, 0, glyph]];
      }
      case 'nil': return null;
      case 'blank': return '';
      case 'false': return false;
      case 'own': return 'Shared title';
      default: return undefined;
    }
  }

  if (profile === 'tree') {
    return {
      'aria-label': 'Computed titles', treeData: data,
      fieldNames: { key: 'code', title: 'caption', children: 'rows' },
      titleRender: title, defaultExpandAll: true, virtual: false,
      onSelect: (keys, info) => notify(['tree', keys, info.node.code, info.node.payload.kind])
    };
  }

  const keys = ['outside', 0, 'rich', 'nil', 'blank'];
  const defaults = profile === 'single' ? { value: 0, label: 'Supplied 0' }
    : profile === 'labeled' ? keys.map(value => ({ value, label: `Supplied ${value}` }))
    : keys;
  return {
    'aria-label': 'Computed selection', treeData: data,
    fieldNames: { value: 'code', label: 'caption', children: 'rows' },
    treeTitleRender: title, defaultValue: defaults, labelInValue: profile !== 'plain',
    multiple: profile !== 'single', maxTagCount: allTags ? undefined : 2,
    treeDefaultExpandAll: true, virtual: false, showSearch: true,
    maxTagPlaceholder(records) {
      const summary = records.map(value);
      return h('span', { 'data-computed-summary': JSON.stringify(summary) }, 'Summary');
    },
    onChange: (values, labels, info) => notify([
      'change', value(values), labels?.map(label) ?? null, info.triggerValue ?? null
    ]),
    onSelect: (key, node) => notify(['select', key, node?.payload.kind])
  };
}

/** Извлекает серверные заголовки и подписи из ReactDOMServer. */
function captureServer() {
  const context = createAntDesignReactServerContext();
  const rendered = runInContext(`
    const h = React.createElement;
    const makeData = (${makeData.toString()});
    const makeProps = (${makeProps.toString()});
    JSON.stringify(${JSON.stringify(computedTitleProfiles)}.map(profile => {
      const intermediate = new Set();
      const props = makeProps(React, profile, makeData(profile, 1), false, () => {}, intermediate);
      const Component = profile === 'tree' ? antd.Tree : antd.TreeSelect;
      const body = ReactDOMServer.renderToStaticMarkup(h(antd.ConfigProvider, {
        theme: { token: { motion: false } }
      }, h(Component, props)));
      return { profile, body, intermediate: [...intermediate] };
    }));
  `, context);
  return JSON.parse(rendered).map(({ profile, body, intermediate }) => ({
    profile, view: readComputedTitleMarkup(body, profile), intermediate
  }));
}

/** Подключает штатные React-компоненты к тем же действиям владельца. */
async function mount(page, scripts, profile) {
  await page.setContent('<main id="mount"></main>');
  for (const script of scripts) {
    await page.addScriptTag({ content: script });
  }
  await page.addScriptTag({ content: `
    window.makeComputedTitleData = ${makeData.toString()};
    window.makeComputedTitleProps = ${makeProps.toString()};
  ` });

  const version = await page.evaluate(profile => {
    const h = React.createElement;
    const events = [];
    const intermediate = new Set();
    const theme = { token: { motion: false } };
    window.readComputedTitleIntermediate = () => [...intermediate];

    /** Обновляет записи и ограничение тегов без замены контрола. */
    function Fixture() {
      const [revision, setRevision] = React.useState(1);
      const [allTags, setAllTags] = React.useState(false);
      const output = React.useRef(null);
      const data = React.useMemo(() => makeComputedTitleData(profile, revision), [revision]);
      const props = makeComputedTitleProps(React, profile, data, allTags, event => {
        events.push(event);
        output.current.textContent = JSON.stringify(events);
      }, intermediate);
      const section = profile === 'tree' ? { 'data-computed-tree': '' }
        : { 'data-computed-selection': '', style: { width: 500 } };
      const Component = profile === 'tree' ? antd.Tree : antd.TreeSelect;
      return h(React.Fragment, null,
        h('button', { id: 'computed-titles-revise', onClick: () => setRevision(2) }, 'Update'),
        h('button', { id: 'computed-titles-expand-tags', onClick: () => setAllTags(true) }, 'Show all'),
        h('output', { id: 'computed-titles-events', hidden: true, ref: output }, '[]'),
        h('output', { id: 'computed-titles-revision', hidden: true }, revision),
        h(antd.ConfigProvider, { theme }, h('section', section, h(Component, props))));
    }

    const root = ReactDOM.createRoot(document.getElementById('mount'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, profile);
  assert.equal(version, antDesignReactReference.version);
}

/** Проверяет один профиль в чистом Chromium, включая сообщения браузера. */
async function captureBrowser(browser, scripts, profile) {
  const { locale, timeZone } = antDesignReactReference;
  const page = await browser.newPage({ viewport: computedTitleViewport, locale, timezoneId: timeZone });
  const diagnostics = [];
  page.on('pageerror', error => diagnostics.push(error.message));
  page.on('console', message => {
    if (['error', 'warning'].includes(message.type())) diagnostics.push(message.text());
  });

  try {
    await mount(page, scripts, profile);
    const view = profile === 'tree' ? await observeComputedTree(page)
      : await observeComputedSelection(page, profile);
    const intermediate = await page.evaluate(() => window.readComputedTitleIntermediate());
    assert.deepEqual(diagnostics, [], profile);
    return { view, intermediate };
  }
  finally {
    await page.close();
  }
}

const output = process.argv[2];
assert.ok(output, 'Pass the output path');
const server = captureServer();
assert.deepEqual(captureServer(), server);
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const profiles = {};
  for (const profile of computedTitleProfiles) {
    const sample = await captureBrowser(browser, scripts, profile);
    assert.deepEqual(await captureBrowser(browser, scripts, profile), sample, profile);
    profiles[profile] = sample;
  }
  const reference = {
    ...antDesignReactReference, viewport: computedTitleViewport, browser: browser.version(), repeat: 2
  };
  writeFileSync(output, JSON.stringify({ reference, server, profiles }, null, 2) + '\n');
}
finally {
  await browser.close();
}
