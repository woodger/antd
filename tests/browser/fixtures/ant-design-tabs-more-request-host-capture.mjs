// Фиксирует контейнер, состояние панели и события опубликованного Tabs More.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import {
  armTabsMoreRequestHost,
  captureTabsMoreRequestNodes,
  performTabsMoreRequest,
  prepareTabsMoreRequest,
  readTabsMoreRequest,
  releaseTabsMoreRequestNodes,
  tabsMoreRequestIds,
  tabsMoreRequestProfiles
} from '../tabs/tabs-more-request-host-driver.ts';
import {
  antDesignReactReference, loadAntDesignReactScripts
} from './ant-design-react-source.mjs';

const viewport = { width: 1100, height: 760 };

/** Монтирует регулируемое меню с отдельным владельцем его контейнеров. */
async function mount(page, scripts, profile) {
  await page.setContent('<!doctype html><main></main>');
  for (const script of scripts) await page.addScriptTag({ content: script });

  const version = await page.evaluate(({ ids, profile }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useState } = React;
    const items = Array.from({ length: 10 }, (_, index) => ({
      key: String(index), label: 'Tab entry ' + index, children: 'Pane ' + index
    }));
    const theme = { token: { motion: false } };
    const events = [];

    /** Выбирает хост по текущей разметке без смены identity функции. */
    function lookup(anchor) {
      const document = anchor.ownerDocument;
      return document.querySelector('[data-more-request-target]') ?? document.body;
    }

    /** Добавляет поле с черновиком рядом с оригинальным меню rc-tabs. */
    function wrapMenu(menu, onContentClick) {
      return h('div', null, h('input', {
        'aria-label': 'More request draft', defaultValue: 'Initial draft'
      }), profile.contentClick && h('button', {
        id: ids.inside, type: 'button', onClick: onContentClick
      }, 'Inside More'), menu);
    }

    /** Хранит управляемую видимость отдельно от расположения хостов. */
    function Fixture() {
      const [open, setOpen] = useState(profile.initialOpen ?? true);
      const [mounted, setMounted] = useState(true);
      const [second, setSecond] = useState(false);
      const root = profile.container === 'tabs' ? { getPopupContainer: lookup } : {};
      const provider = profile.container === 'provider' ? { getPopupContainer: lookup } : {};

      /** Записывает событие без изменения входных данных Tabs. */
      function record(event) {
        events.push(event);
        document.getElementById(ids.events).textContent = JSON.stringify(events);
      }

      /** Вариант с flushSync проверяет смену DOM внутри обработчика. */
      function applyOwner(next) {
        if (profile.sync) ReactDOM.flushSync(commit);
        else commit();

        /** Применяет нужное для сценария обновление владельца. */
        function commit() {
          if (profile.host === 'mount' || profile.host === 'replace') {
            const destination = document.getElementById(ids.events).dataset.requestHost;
            setSecond(destination === ids.second);
          }
          if (profile.accept === 'visibility') setOpen(next);
          if (profile.accept === 'unmount') setMounted(false);
        }
      }

      /** Обновляет владельца на самом запросе или оставляет это обработчику клика. */
      function onVisibleChange(next) {
        record(next);
        if (!profile.updateOnClick) applyOwner(next);
      }

      /** Фиксирует порядок обработки при смене хоста из обработчика кнопки. */
      function onClick() {
        record('click');
        applyOwner(open);
      }

      /** Наблюдает клик, дошедший до панели, и при необходимости меняет хост. */
      function onOverlayClick() {
        record('overlay');
        if (profile.contentClick === 'owner') applyOwner(open);
      }

      /** Меняет DOM до того, как клик дойдёт до обработчика панели. */
      function onContentClick() {
        if (profile.contentClick === 'child') {
          record('content');
          applyOwner(open);
        }
      }

      const more = {
        icon: 'More tabs', trigger: profile.action === 'focus' ? 'focus' : 'click',
        visible: open, popupRender: profile.contentClick ? menu => wrapMenu(menu, onContentClick)
          : wrapMenu,
        onVisibleChange, ...(profile.updateOnClick ? { onClick } : {}),
        ...(profile.contentClick && profile.contentClick !== 'unobserved' ? { onOverlayClick } : {}),
        ...(profile.container ? {} : { getPopupContainer: lookup }),
        forceRender: profile.forceRender, mask: profile.mask
      };

      return h('section', { id: ids.fixture },
        h(antd.ConfigProvider, { theme, ...provider },
          h('div', { style: { margin: 120, width: 275 } },
            h('button', { id: ids.outside, type: 'button' }, 'Outside More'),
            profile.closeFirst && h('button', {
              id: ids.close, type: 'button', onClick: () => setOpen(false)
            }, 'Close More'),
            mounted && h(antd.Tabs, { ...root, items, more }))),
        (!second || profile.host !== 'replace') && h('div', {
          id: ids.first, 'data-more-request-host': '',
          'data-more-request-target': second ? undefined : ''
        }),
        (second || profile.host === 'passive') && h('div', {
          id: ids.second, 'data-more-request-host': '',
          'data-more-request-target': second ? '' : undefined
        }),
        h('output', { id: ids.events }, '[]'));
    }

    const root = ReactDOM.createRoot(document.querySelector('main'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, { ids: tabsMoreRequestIds, profile });
  assert.equal(version, antDesignReactReference.version);
}

/** Сравнивает кадр до запроса с кадром после удержания или смены видимости. */
async function recordRequest(page, profile, index) {
  const secondHost = index % 2 === 0;
  const nodes = await captureTabsMoreRequestNodes(
    page, profile, secondHost ? 'Edited draft' : 'Edited again'
  );
  try {
    const before = await readTabsMoreRequest(page, nodes);
    await armTabsMoreRequestHost(page, profile, secondHost);
    assert.deepEqual(await readTabsMoreRequest(page, nodes), before);

    await performTabsMoreRequest(page, profile.sequence?.[index] ?? profile.action);
    return { before, after: await readTabsMoreRequest(page, nodes) };
  }
  finally {
    await releaseTabsMoreRequestNodes(nodes);
  }
}

/** Проверяет отсутствие ошибок страницы и снимает один или два последовательных запроса. */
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
    await prepareTabsMoreRequest(page, profile);
    const requestCount = profile.accept ? 1 : profile.sequence?.length ?? profile.attempts ?? 2;
    const requests = [];
    for (let index = 0; index < requestCount; index++) {
      requests.push(await recordRequest(page, profile, index));
    }

    assert.deepEqual(diagnostics, []);
    return { id: profile.id, requests };
  }
  catch (error) {
    throw new Error('Tabs More request capture failed for ' + profile.id, { cause: error });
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
  for (const profile of tabsMoreRequestProfiles) {
    const sample = await capture(browser, scripts, profile);
    assert.deepEqual(await capture(browser, scripts, profile), sample, profile.id);
    cases.push(sample);
  }
  const reference = { ...antDesignReactReference, browser: browser.version(), viewport, repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
