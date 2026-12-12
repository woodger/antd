// Снимает поведение портала при вводе запроса в компонентах Ant Design React.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import {
  antDesignReactReference, loadAntDesignReactScripts
} from './ant-design-react-source.mjs';

const viewport = { width: 1100, height: 760 };
const profiles = ['Select', 'AutoComplete', 'TreeSelect'].flatMap(family =>
  ['local', 'provider'].flatMap(mode =>
    ['same', 'existing', 'added', 'replaced'].map(host => ({ family, mode, host }))));
profiles.push(
  { family: 'Cascader', mode: 'provider', host: 'existing' },
  { family: 'Cascader', mode: 'local', host: 'replaced' },
  ...['Select', 'AutoComplete', 'TreeSelect', 'Cascader'].map(family => ({
    family, mode: 'local', host: 'existing', controlled: true
  })),
  { family: 'AutoComplete', mode: 'provider', host: 'existing', controlled: true, fixedValue: true }
);

/** Монтирует стабильный getter и позволяет onSearch менять только разметку вокруг компонента. */
async function mount(page, scripts, profile) {
  await page.setContent('<!doctype html><main style="margin:100px"></main>');
  for (const content of scripts) await page.addScriptTag({ content });

  const version = await page.evaluate(({ family, mode, host, controlled, fixedValue }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useMemo, useState } = React;
    const Control = antd[family];
    const theme = { token: { motion: false } };
    const classNames = { popup: { root: 'choice-search-panel' } };
    const options = ['Alpha', 'Beta'].map(label => ({ value: label, key: label, label, title: label }));
    const data = family === 'TreeSelect' ? { treeData: options } : { options };
    window.choiceSearchEvents = [];

    /** Сначала находит новый хост в документе текущего триггера. */
    function lookup(anchor) {
      const doc = anchor.ownerDocument;
      return doc.querySelector('[data-choice-search-mounted]')
        ?? doc.querySelector('[data-choice-search-target]') ?? doc.body;
    }

    /** Добавляет или заменяет контейнер из callback поиска с теми же options и showSearch. */
    function Fixture() {
      const [mounted, setMounted] = useState(false);
      const [custom, setCustom] = useState(true);
      const search = useMemo(() => ({
        ...(family === 'AutoComplete' ? { filterOption: true } : {}),
        ...(controlled ? { searchValue: '' } : {}),
        onSearch(query) {
          window.choiceSearchEvents.push(query);
          if (query === 'Beta' && (host === 'added' || host === 'replaced')) setMounted(true);
        }
      }), []);

      return h(antd.ConfigProvider, {
        theme, getPopupContainer: custom && mode === 'provider' ? lookup : undefined
      },
      h('button', { id: 'restore-choice-popup', onClick: () => setCustom(false) }, 'Use default container'),
      (host !== 'replaced' || !mounted) && h('div', {
        id: 'choice-search-one', 'data-choice-search-host': '', 'data-choice-search-target': ''
      }),
      h(Control, {
        ...data, showSearch: search, classNames, style: { width: 220 },
        ...(fixedValue ? { value: '' } : {}),
        getPopupContainer: custom && mode === 'local' ? lookup : undefined
      }),
      host === 'existing' && h('div', { id: 'choice-search-two', 'data-choice-search-host': '' }),
      mounted && h('div', {
        id: 'choice-search-two', 'data-choice-search-host': '', 'data-choice-search-mounted': ''
      }));
    }

    ReactDOM.flushSync(() => ReactDOM.createRoot(document.querySelector('main')).render(h(Fixture)));
    return antd.version;
  }, profile);
  assert.equal(version, antDesignReactReference.version);
}

/** Ждёт завершения DOM-изменений и позиционирования портала. */
async function settle(page) {
  await page.evaluate(async () => {
    for (let index = 0; index < 5; index++) await new Promise(requestAnimationFrame);
  });
}

/** Сохраняет исходные измерения фильтрации, узлов DOM и курсора в поле. */
async function snapshot(page, original) {
  const panel = page.locator('.choice-search-panel').filter({ visible: true });
  const frame = await panel.evaluate((node, previous) => {
    const editor = document.querySelector('input[role="combobox"]');
    return {
      host: node.closest('[data-choice-search-host]')?.id ?? null,
      samePanel: node === previous.panel,
      sameEditor: editor === previous.editor,
      focused: editor === editor.ownerDocument.activeElement,
      text: editor.value,
      selection: [editor.selectionStart, editor.selectionEnd],
      searches: window.choiceSearchEvents
    };
  }, original);
  const labels = [];
  for (const label of ['Alpha', 'Beta']) {
    const row = panel.getByText(label, { exact: true }).filter({ visible: true }).last();
    if (await row.isVisible()) labels.push(label);
  }
  return { ...frame, labels };
}

/** Проверяет поиск и переход с заменённого контейнера на контейнер по умолчанию. */
async function capture(browser, scripts, profile) {
  const page = await browser.newPage({
    viewport, reducedMotion: 'reduce', locale: antDesignReactReference.locale,
    timezoneId: antDesignReactReference.timeZone
  });
  const diagnostics = [];
  page.on('pageerror', error => diagnostics.push(error.message));
  page.on('console', message => {
    if (['error', 'warning'].includes(message.type())) diagnostics.push(message.text());
  });

  try {
    await mount(page, scripts, profile);
    const editor = page.getByRole('combobox');
    await editor.click();
    const panel = page.locator('.choice-search-panel').filter({ visible: true });
    await panel.getByText('Alpha', { exact: true }).filter({ visible: true }).last().waitFor();
    await settle(page);

    const original = { panel: await panel.elementHandle(), editor: await editor.elementHandle() };
    const initial = await snapshot(page, original);
    assert.deepEqual(initial.labels, ['Alpha', 'Beta']);
    if (profile.host === 'existing') await page.evaluate(() => {
      document.getElementById('choice-search-one').removeAttribute('data-choice-search-target');
      document.getElementById('choice-search-two').setAttribute('data-choice-search-target', '');
    });
    await settle(page);
    const before = await snapshot(page, original);
    assert.deepEqual(before, initial);

    await editor.fill('Beta');
    if (!profile.controlled) {
      await panel.getByText('Alpha', { exact: true }).filter({ visible: true }).last()
        .waitFor({ state: 'hidden' });
    }
    await settle(page);
    const searched = await snapshot(page, original);
    assert.deepEqual(searched.labels, profile.controlled ? ['Alpha', 'Beta'] : ['Beta']);
    assert.equal(searched.host, profile.host === 'same' ? 'choice-search-one' : 'choice-search-two');

    let restored;
    if (profile.host === 'replaced') {
      await page.locator('#restore-choice-popup').evaluate(button => button.click());
      await settle(page);
      restored = await snapshot(page, original);
      assert.equal(restored.host, null);
    }

    await editor.press('Escape');
    await panel.waitFor({ state: 'hidden' });
    const dismissed = await editor.evaluate(node => node === node.ownerDocument.activeElement);
    assert.deepEqual(diagnostics, []);
    return { ...profile, initial, before, searched, restored, dismissed };
  }
  finally {
    await page.close();
  }
}

const output = process.argv[2];
assert.ok(output, 'Pass the reference output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const cases = [];

  // Record only reproducible results and identify the failing profile on error.
  async function recordProfile(profile) {
    try {
      const sample = await capture(browser, scripts, profile);
      assert.deepEqual(await capture(browser, scripts, profile), sample);
      cases.push(sample);
    }
    catch (error) {
      throw new Error(`Choice search capture failed for ${Object.values(profile).join('/')}`,
        { cause: error });
    }
  }

  for (const profile of profiles) {
    await recordProfile(profile);
  }
  const reference = { ...antDesignReactReference, browser: browser.version(), viewport, repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
