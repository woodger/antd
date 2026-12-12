// Сохраняет навигацию Ant Design с прежним хостом и с переносом, включая remount списка.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  activationEventCount, activationOptions, activationProfiles, armActivation, performActivation,
  prepareActivation, readActivation, settleActivation
} from '../select-activation-container.ts';

const viewport = { width: 1100, height: 760 };

/** Монтирует публичный компонент со стабильным getter и отдельным журналом callbacks. */
async function mount(page, scripts, profile) {
  await page.setContent('<!doctype html><main></main>');
  for (const source of scripts) await page.addScriptTag({ content: source });

  const version = await page.evaluate(({ profile, options }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useState } = React;
    const events = [];
    const theme = { token: { motion: false } };

    /** Записывает событие без рендера владельца, если хост не меняется. */
    function record(name, value) {
      events.push([name, value]);
      document.getElementById('activation-events').textContent = JSON.stringify(events);
    }

    /** Ищет хост в DOM документа триггера. */
    function lookup(anchor) {
      const doc = anchor.ownerDocument;
      return doc.querySelector('[data-activation-current]')
        ?? doc.querySelector('[data-activation-target]') ?? doc.body;
    }

    /** Добавляет хост только из подготовленного запроса onActive. */
    function Fixture() {
      const [mounted, setMounted] = useState(false);
      const Control = antd[profile.family];
      const choice = profile.family === 'Select' ? {
        mode: profile.mode, defaultActiveFirstOption: !profile.neutral,
        showSearch: { autoClearSearchValue: false }
      } : { showSearch: { filterOption: true }, backfill: profile.backfill };

      /** Фиксирует активный пункт, прежде чем смонтировать хост владельца. */
      function onActive(value) {
        record('active', value);
        const section = document.getElementById('select-activation-container-fixture');
        if (!section.hasAttribute('data-activation-armed')) return;
        section.removeAttribute('data-activation-armed');
        setMounted(true);
      }

      return h('section', { id: 'select-activation-container-fixture', style: { margin: 100 } },
        h(antd.ConfigProvider, { theme, getPopupContainer: profile.provider ? lookup : undefined },
          (profile.target !== 'replaced' || !mounted) && h('div', {
            id: 'activation-host-one', 'data-activation-host': '', 'data-activation-target': ''
          }),
          h(Control, {
            ...choice, id: 'activation-editor', options, virtual: Boolean(profile.virtual),
            listHeight: profile.virtual ? 96 : undefined, style: { width: 228 },
            classNames: { popup: { root: 'activation-container-panel' } },
            getPopupContainer: profile.provider ? undefined : lookup,
            onActive: profile.noListener ? undefined : onActive,
            onChange: value => record('change', value)
          }),
          (profile.target === 'existing' || mounted) && h('div', {
            id: 'activation-host-two', 'data-activation-host': '',
            'data-activation-current': mounted ? '' : undefined
          }),
          h('output', { id: 'activation-events' })));
    }

    const root = ReactDOM.createRoot(document.querySelector('main'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, { profile, options: activationOptions(profile) });
  assert.equal(version, antDesignReactReference.version);
}

/** Читает результат реального жеста, сохраняя связь с исходными узлами. */
async function observe(page, profile, retarget) {
  const panel = page.locator('.activation-container-panel').filter({ visible: true });
  const editor = page.getByRole('combobox');
  await prepareActivation(page, panel, profile);

  const nodes = { panel: await panel.elementHandle(), editor: await editor.elementHandle() };
  const count = await activationEventCount(page);
  const initial = await readActivation(panel, nodes, count);
  await armActivation(page, retarget, profile);
  await settleActivation(page);
  const before = await readActivation(panel, nodes, count);
  assert.deepEqual(before, initial);

  await performActivation(page, panel, profile);
  const after = await readActivation(panel, nodes, count);
  await nodes.panel.dispose();
  await nodes.editor.dispose();
  return { before, after };
}

/** Каждый замер запускается в новом документе и проверяет диагностику браузера. */
async function record(browser, scripts, profile, retarget) {
  const { locale, timeZone: timezoneId } = antDesignReactReference;
  const page = await browser.newPage({ viewport, locale, timezoneId, reducedMotion: 'reduce' });
  const diagnostics = [];
  page.on('pageerror', error => diagnostics.push(error.message));
  page.on('console', message => {
    if (['warning', 'error'].includes(message.type())) diagnostics.push(message.text());
  });

  try {
    await mount(page, scripts, profile);
    const frames = await observe(page, profile, retarget);
    assert.deepEqual(diagnostics, []);
    return frames;
  }
  finally {
    await page.close();
  }
}

/** Повторяет оба замера, чтобы результат не зависел от одного выполнения. */
async function capture(browser, scripts, profile) {
  try {
    const stationary = await record(browser, scripts, profile, false);
    const retargeted = await record(browser, scripts, profile, true);
    const replayStationary = await record(browser, scripts, profile, false);
    const replayRetargeted = await record(browser, scripts, profile, true);

    assert.deepEqual(replayStationary, stationary);
    assert.deepEqual(replayRetargeted, retargeted);
    return { id: profile.id, stationary, retargeted };
  }
  catch (error) {
    throw new Error(`Popup activation capture failed for ${profile.id}`, { cause: error });
  }
}

const output = process.argv[2];
assert.ok(output, 'Pass the reference output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const cases = [];
  for (const profile of activationProfiles) {
    cases.push(await capture(browser, scripts, profile));
  }
  const reference = { ...antDesignReactReference, browser: browser.version(), viewport, repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
