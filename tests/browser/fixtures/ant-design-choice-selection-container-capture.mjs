// Снимает перенос портала при выборе и снятии выбора с сохранённым запросом.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import {
  antDesignReactReference, loadAntDesignReactScripts
} from './ant-design-react-source.mjs';

const viewport = { width: 1100, height: 760 };
const profiles = ['Select', 'TreeSelect', 'Cascader'].flatMap(family => [
  { family, mode: 'local', host: 'same', flow: 'round-trip' },
  { family, mode: 'local', host: 'existing', flow: 'round-trip' },
  { family, mode: 'provider', host: 'existing', flow: 'round-trip' },
  { family, mode: 'local', host: 'added', flow: 'round-trip' },
  { family, mode: 'provider', host: 'replaced', flow: 'round-trip' },
  { family, mode: 'local', host: 'existing', flow: 'reject-select' },
  { family, mode: 'provider', host: 'existing', flow: 'reject-deselect' }
]);
profiles.push(
  { family: 'Select', variant: 'tags', mode: 'local', host: 'existing', flow: 'round-trip' },
  { family: 'Select', variant: 'tags', mode: 'provider', host: 'existing', flow: 'reject-select' },
  { family: 'TreeSelect', variant: 'multiple', mode: 'local', host: 'existing', flow: 'round-trip' },
  { family: 'TreeSelect', variant: 'multiple', mode: 'provider', host: 'existing', flow: 'reject-deselect' }
);

/** Монтирует открываемый пользователем список со стабильными параметрами и getter. */
async function mount(page, scripts, profile) {
  await page.setContent('<!doctype html><main style="margin:100px"></main>');
  for (const content of scripts) await page.addScriptTag({ content });

  const version = await page.evaluate(({ family, variant, mode, host, flow }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useState } = React;
    const Control = antd[family];
    const theme = { token: { motion: false } };
    const classNames = { popup: { root: 'choice-selection-panel' } };
    const options = ['Alpha', 'Beta'].map(label => ({ value: label, key: label, label, title: label }));
    const showSearch = { autoClearSearchValue: false };
    const selected = flow === 'reject-deselect' ? ['Alpha'] : [];
    const controlledValue = family === 'Cascader' ? selected.map(label => [label]) : selected;
    let data;
    if (family === 'TreeSelect') {
      data = { treeData: options, treeCheckable: variant !== 'multiple', multiple: true };
    }
    else if (family === 'Cascader') {
      data = { options, multiple: true };
    }
    else {
      data = { options, mode: variant ?? 'multiple' };
    }
    window.choiceSelectionEvents = [];

    /** Находит новый хост после того, как владелец обновил DOM из onChange. */
    function lookup(anchor) {
      const doc = anchor.ownerDocument;
      return doc.querySelector('[data-choice-selection-current]')
        ?? doc.querySelector('[data-choice-selection-target]') ?? doc.body;
    }

    /** В контролируемом режиме сохраняет исходное значение редактора. */
    function Fixture() {
      const [step, setStep] = useState(0);

      /** Записывает результат выбора и при необходимости монтирует следующий хост. */
      function change(next) {
        window.choiceSelectionEvents.push(next);
        if (host === 'added' || host === 'replaced') setStep(previous => previous + 1);
      }

      return h(antd.ConfigProvider, {
        theme, getPopupContainer: mode === 'provider' ? lookup : undefined
      },
      (host !== 'replaced' || step === 0) && h('div', {
        id: 'choice-selection-one', 'data-choice-selection-host': '', 'data-choice-selection-target': ''
      }),
      h('div', { id: 'choice-selection-field' }, h(Control, {
        ...data, showSearch, classNames, style: { width: 220 }, onChange: change,
        ...(flow !== 'round-trip' ? { value: controlledValue } : {}),
        getPopupContainer: mode === 'local' ? lookup : undefined
      })),
      (host === 'existing' || step === 1 || host === 'added' && step > 1) && h('div', {
        id: 'choice-selection-two', 'data-choice-selection-host': '',
        'data-choice-selection-current': step === 1 ? '' : undefined
      }),
      step === 2 && h('div', {
        id: 'choice-selection-three', 'data-choice-selection-host': '', 'data-choice-selection-current': ''
      }));
    }

    ReactDOM.flushSync(() => ReactDOM.createRoot(document.querySelector('main')).render(h(Fixture)));
    return antd.version;
  }, profile);
  assert.equal(version, antDesignReactReference.version);
}

/** Ждёт commit портала и эффектов позиционирования. */
async function settle(page) {
  await page.evaluate(async () => {
    for (let index = 0; index < 5; index++) await new Promise(requestAnimationFrame);
  });
}

/** Сохраняет состояние панели, поля и публичных событий. */
async function snapshot(panel, previous) {
  return panel.evaluate((node, original) => {
    const field = document.getElementById('choice-selection-field');
    const editor = field.querySelector('input[role="combobox"]');
    const tags = Array.from(field.querySelectorAll('.ant-select-selection-item-content'),
      tag => tag.textContent.trim());

    return {
      host: node.closest('[data-choice-selection-host]')?.id ?? null,
      samePanel: node === original.panel,
      sameEditor: editor === original.editor,
      focused: editor === editor.ownerDocument.activeElement,
      query: editor.value,
      tags,
      changes: window.choiceSelectionEvents
    };
  }, previous);
}

/** Меняет маркер хоста через DOM без обновления props или состояния React. */
async function switchTarget(page, index) {
  await page.evaluate(next => {
    const first = document.getElementById('choice-selection-one');
    const second = document.getElementById('choice-selection-two');
    first.toggleAttribute('data-choice-selection-target', next === 1);
    second.toggleAttribute('data-choice-selection-target', next === 0);
  }, index);
}

/** Проверяет действие после перемещения указателя и записи стабильного исходного кадра. */
async function performChoice(page, panel, editor, profile, index) {
  const option = panel.getByText('Alpha', { exact: true }).filter({ visible: true }).last();
  await option.hover();
  await settle(page);

  const previous = { panel: await panel.elementHandle(), editor: await editor.elementHandle() };
  const initial = await snapshot(panel, previous);
  if (profile.host === 'existing') await switchTarget(page, index);
  await settle(page);
  const before = await snapshot(panel, previous);
  assert.deepEqual(before, initial);

  await option.click();
  await settle(page);
  const changed = await snapshot(panel, previous);
  assert.equal(changed.query, 'a');
  assert.equal(changed.changes.length, index + 1);
  const deselect = profile.flow === 'reject-deselect' || index === 1;
  const selected = profile.family === 'Cascader' ? [['Alpha']] : ['Alpha'];
  assert.deepEqual(changed.changes[index], deselect ? [] : selected);
  const expectsTag = profile.flow === 'reject-deselect' || profile.flow === 'round-trip' && index === 0;
  assert.deepEqual(changed.tags, expectsTag ? ['Alpha'] : []);

  await previous.panel.dispose();
  await previous.editor.dispose();
  return { initial, before, changed };
}

/** Записывает одно отклонённое действие или выбор со снятием выбора. */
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
    const panel = page.locator('.choice-selection-panel').filter({ visible: true });
    await editor.click();
    await panel.getByText('Alpha', { exact: true }).filter({ visible: true }).last().waitFor();
    await editor.fill('a');
    const frames = [await performChoice(page, panel, editor, profile, 0)];
    if (profile.flow === 'round-trip') {
      frames.push(await performChoice(page, panel, editor, profile, 1));
    }

    await editor.press('Escape');
    await panel.waitFor({ state: 'hidden' });
    const dismissed = await editor.evaluate(node => node === node.ownerDocument.activeElement);
    assert.deepEqual(diagnostics, []);
    return { ...profile, frames, dismissed };
  }
  finally {
    await page.close();
  }
}

/** Повторяет сценарий и указывает профиль при ошибке записи или расхождении. */
async function captureRepeated(browser, scripts, profile) {
  try {
    const sample = await capture(browser, scripts, profile);
    const repeated = await capture(browser, scripts, profile);

    assert.deepEqual(repeated, sample);
    return sample;
  }
  catch (error) {
    throw new Error(`Choice selection capture failed for ${Object.values(profile).join('/')}`,
      { cause: error });
  }
}

const output = process.argv[2];
assert.ok(output, 'Pass the reference output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const cases = [];
  for (const profile of profiles) {
    cases.push(await captureRepeated(browser, scripts, profile));
  }
  const reference = { ...antDesignReactReference, browser: browser.version(), viewport, repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
