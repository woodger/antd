// Records host updates and declined requests in the official Ant Design browser bundle.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  disposeDropdownHost, dropdownHostIds, dropdownVisibilityProfiles,
  prepareDropdownHost, readDropdownHost, useDropdownHost
} from '../dropdown/dropdown-visibility-host-driver.ts';

const viewport = { width: 1100, height: 760 };

/** Монтирует неизменённый Dropdown с теми же публичными действиями владельца. */
async function mount(page, scripts, profile) {
  await page.setContent('<!doctype html><main></main>');
  for (const content of scripts) await page.addScriptTag({ content });

  const version = await page.evaluate(({ profile, ids }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useState } = React;
    const { hostOwner, replace, provider, forceRender, initialOpen, accept, trigger, steps } = profile;
    const twoHosts = steps.includes('mark-first') || steps.includes('mark-second');
    const events = [];
    const theme = { token: { motion: false } };
    const menu = { items: [{ key: 'entry', label: 'Entry' }] };
    let setSecond;
    let setVisible;
    let setPresent;

    /** Читает текущий хост без зависимости от нового объекта props. */
    function lookup(anchor) {
      if (anchor?.id !== ids.trigger) throw new Error('Unexpected Dropdown trigger');
      const document = anchor.ownerDocument;
      const target = document.querySelector('[data-dropdown-visibility-target]');
      document.getElementById(ids.fixture)?.setAttribute('data-resolved-host', target?.id ?? '');
      return target;
    }

    /** Пишет события в DOM без дополнительного рендера владельца. */
    function record(event) {
      events.push(event);
      document.getElementById(ids.events).textContent = JSON.stringify(events);
    }

    /** Использует выбор хоста, заданный до вызова обработчика. */
    function updateHost() {
      const request = document.getElementById(ids.fixture)?.getAttribute('data-host-request');
      if (request) setSecond(request === 'second');
    }

    /** Отклоняет запрос, пока профиль явно не предписывает закрытие или удаление. */
    function notifyVisibility(next, { source }) {
      record(['open', next, source]);
      if (hostOwner === 'visibility' || hostOwner === 'binding') updateHost();
      if (!next && accept === 'close') setVisible(false);
      if (!next && accept === 'unmount') setPresent(false);
    }

    /** Отмечает callback поверхности после обработчика дочернего элемента. */
    function clickOverlay() {
      record(['overlay']);
      updateHost();
    }

    /** Оставляет инструмент остановки всплытия внутри настоящего popup. */
    function clickContent(event, stopped = false) {
      record([stopped ? 'stop' : 'content']);
      if (hostOwner === 'content') updateHost();
      if (stopped) event.stopPropagation();
    }

    /** Добавляет редактируемый черновик рядом с настоящим списком команд. */
    function renderPopup(origin) {
      return h('div', null,
        h('input', { 'aria-label': 'Dropdown draft', defaultValue: 'Initial Dropdown draft' }),
        h('button', { type: 'button', onClick: event => clickContent(event) }, 'Popup content'),
        h('button', { type: 'button', onClick: event => clickContent(event, true) }, 'Stop popup click'),
        origin);
    }

    const options = {
      menu,
      trigger: [trigger === 'hover' ? 'hover' : 'click'],
      showAction: trigger === 'focus' ? ['focus'] : undefined,
      hideAction: trigger === 'focus' ? [] : undefined,
      forceRender,
      mouseLeaveDelay: 0.05,
      classNames: { root: 'dropdown-visibility-panel' },
      popupRender: renderPopup,
      getPopupContainer: provider ? undefined : lookup,
      onOpenChange: notifyVisibility,
      onOverlayClick: hostOwner === 'overlay' ? clickOverlay : undefined
    };

    /** Использует controlled open и те же ветки DOM, что и приложение Svelte. */
    function Fixture() {
      const [open, changeOpen] = useState(initialOpen !== false);
      const [second, changeHost] = useState(false);
      const [mounted, changeMounted] = useState(true);
      setVisible = changeOpen;
      setSecond = changeHost;
      setPresent = changeMounted;
      const anchor = h('button', { id: ids.trigger, type: 'button' }, 'Trigger');

      return h('section', { id: ids.fixture, style: { position: 'fixed', top: 130, left: 120 } },
        h(antd.ConfigProvider, { theme, getPopupContainer: provider ? lookup : undefined },
          mounted && h(antd.Dropdown, { ...options, open }, anchor),
          (!second || !replace) && h('div', {
            id: ids.first, 'data-dropdown-visibility-host': '',
            'data-dropdown-visibility-target': second ? undefined : ''
          }),
          (second || twoHosts) && h('div', {
            id: ids.second, 'data-dropdown-visibility-host': '',
            'data-dropdown-visibility-target': second ? '' : undefined
          })),
        h('button', { id: ids.outside, type: 'button', style: { marginTop: 200 } }, 'Outside'),
        h('button', { id: ids.open, type: 'button', onClick: () => setVisible(true) }, 'Accept opening'),
        h('button', { id: ids.close, type: 'button', onClick: () => setVisible(false) }, 'Accept dismissal'),
        h('output', { id: ids.events }, '[]'));
    }

    const root = ReactDOM.createRoot(document.querySelector('main'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, { profile, ids: dropdownHostIds });

  assert.equal(version, antDesignReactReference.version);
}

/** Снимает начальную панель и каждое действие, пока живы исходные DOM handles. */
async function readFrames(page, profile) {
  const elements = await prepareDropdownHost(page, profile);
  try {
    const initial = await readDropdownHost(page, elements);
    const stages = [];
    for (const step of profile.steps) {
      await useDropdownHost(page, step);
      stages.push({ step, frame: await readDropdownHost(page, elements) });
    }
    return { id: profile.id, initial, stages };
  }
  finally {
    await disposeDropdownHost(elements);
  }
}

/** Проверяет, что браузер не сообщил об ошибке в любом из кадров. */
async function capture(browser, scripts, profile) {
  const { locale, timeZone: timezoneId } = antDesignReactReference;
  const page = await browser.newPage({ viewport, locale, timezoneId, reducedMotion: 'reduce' });
  const diagnostics = [];
  page.on('pageerror', error => diagnostics.push(error.message));
  page.on('console', message => {
    if (['error', 'warning'].includes(message.type())) diagnostics.push(message.text());
  });

  try {
    await mount(page, scripts, profile);
    const frames = await readFrames(page, profile);
    assert.deepEqual(diagnostics, []);
    return frames;
  }
  catch (error) {
    throw new Error(`Dropdown visibility capture failed for ${profile.id}`, { cause: error });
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
  for (const profile of dropdownVisibilityProfiles) {
    const result = await capture(browser, scripts, profile);
    assert.deepEqual(await capture(browser, scripts, profile), result, profile.id);
    cases.push(result);
  }
  const reference = { ...antDesignReactReference, browser: browser.version(), viewport, repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
