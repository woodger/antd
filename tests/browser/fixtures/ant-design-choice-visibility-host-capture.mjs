// Снимает видимость и перенос списка из опубликованной сборки Ant Design React.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  armChoiceVisibility, choiceVisibilityIds, choiceVisibilityPanelClass, choiceVisibilityProfiles,
  initializeChoiceVisibility, performChoiceVisibilityRequest, readChoiceVisibility
} from '../popup/choice-visibility-host-driver.ts';

const viewport = { width: 1100, height: 760 };

/** Монтирует исходный компонент с управляемым open и стабильным getter контейнера. */
function mount({ profile, ids, panelClass }) {
  const { React, ReactDOM, antd } = window;
  const { createElement: h, useState } = React;
  const Component = antd[profile.family];
  const options = ['Alpha', 'Beta'].map(value => ({ value, label: value, title: value, key: value }));
  const data = profile.family === 'TreeSelect' ? { treeData: options } : { options };
  const theme = { token: { motion: false } };
  const classNames = { popup: { root: panelClass } };
  const requests = [];
  const events = document.getElementById(ids.events);
  const trace = document.getElementById(ids.lookup);

  /** Записывает смену назначения без повторов от промежуточных рендеров одного хоста. */
  function lookup(anchor) {
    const doc = anchor.ownerDocument;
    const host = doc.querySelector('[data-choice-visibility-target]') ?? doc.body;
    const value = host.id || 'body';
    const current = trace.textContent;
    if (current.split(' ').at(-1) !== value) {
      trace.textContent = current ? `${current} ${value}` : value;
    }
    return host;
  }

  /** Возвращает исходное меню в профиле с popupRender. */
  function renderMenu(menu) {
    return menu;
  }

  /** Управляет размещением и временем жизни поля через его публичный обработчик. */
  function Owner() {
    const [open, updateOpen] = useState(profile.phase === 'initial' || profile.phase === 'retained');
    const [second, updateSecond] = useState(false);
    const [mounted, setMounted] = useState(true);

    /** Перестраивает хост в отдельном рендере того же владельца. */
    function request(next) {
      requests.push(next);
      events.textContent = JSON.stringify(requests);
      if (profile.mode === 'mount' || profile.mode === 'accept') updateSecond(!second);
      if (profile.mode === 'replace') ReactDOM.flushSync(() => updateSecond(!second));
      if (profile.mode === 'accept') updateOpen(next);
      if (profile.mode === 'unmount') ReactDOM.flushSync(() => setMounted(false));
    }

    return h(antd.ConfigProvider, { theme, getPopupContainer: profile.provider ? lookup : undefined },
      (profile.mode !== 'replace' || !second) && h('div', {
        id: ids.first, 'data-choice-visibility-target': second ? undefined : ''
      }),
      h('button', { id: ids.open, onClick: () => updateOpen(true) }, 'Apply open'),
      h('button', { id: ids.close, onClick: () => updateOpen(false) }, 'Apply close'),
      h('button', { id: ids.outside }, 'Outside'),
      mounted && h(Component, {
        ...data, open, classNames, style: { width: 220 }, onOpenChange: request,
        getPopupContainer: profile.provider ? undefined : lookup,
        popupRender: profile.custom ? renderMenu : undefined
      }),
      (second || profile.mode === 'passive') && h('div', {
        id: ids.second, 'data-choice-visibility-target': second ? '' : undefined
      }));
  }

  ReactDOM.flushSync(() => ReactDOM.createRoot(document.querySelector('main')).render(h(Owner)));
  return antd.version;
}

/** Сохраняет непрерывный журнал до и после каждого действия на чистой странице. */
async function capture(browser, scripts, profile) {
  const { locale, timeZone } = antDesignReactReference;
  const page = await browser.newPage({ viewport, locale, timezoneId: timeZone, reducedMotion: 'reduce' });
  page.setDefaultTimeout(6000);
  const diagnostics = [];
  page.on('pageerror', error => diagnostics.push(error.message));
  page.on('console', message => {
    if (['warning', 'error'].includes(message.type())) diagnostics.push(message.text());
  });

  try {
    const ids = choiceVisibilityIds;
    await page.setContent(
      '<!doctype html><main style="margin:140px 215px"></main>'
      + `<output id="${ids.events}">[]</output><output hidden id="${ids.lookup}"></output>`
    );
    for (const content of scripts) await page.addScriptTag({ content });
    const version = await page.evaluate(mount, { profile, ids, panelClass: choiceVisibilityPanelClass });
    assert.equal(version, antDesignReactReference.version);

    await initializeChoiceVisibility(page, profile);
    const initial = await readChoiceVisibility(page);
    const requests = [];
    const count = ['accept', 'unmount'].includes(profile.mode) ? 1 : 2;
    for (let index = 0; index < count; index++) {
      await armChoiceVisibility(page, profile, index);
      const before = await readChoiceVisibility(page);
      await performChoiceVisibilityRequest(page, profile.action);
      const after = await readChoiceVisibility(page);
      requests.push({ before, after });
    }
    assert.deepEqual(diagnostics, []);
    return { profile, initial, requests };
  }
  catch (error) {
    throw new Error('Choice visibility capture failed for ' + profile.id, { cause: error });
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
  for (const profile of choiceVisibilityProfiles) {
    const result = await capture(browser, scripts, profile);
    assert.deepEqual(await capture(browser, scripts, profile), result, profile.id);
    cases.push(result);
  }
  const reference = { ...antDesignReactReference, viewport, browser: browser.version(), repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
