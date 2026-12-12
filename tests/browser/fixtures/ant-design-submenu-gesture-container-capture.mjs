// Снимает разрешение контейнера удерживаемого подменю при жестах заголовка и смене фокуса.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  changeSubmenuTarget, performSubmenuGesture, prepareSubmenuGesture,
  readSubmenuGesture, readSubmenuGestureEvents, submenuGestureProfiles
} from '../menu/submenu-gesture-container-driver.ts';

const viewport = { width: 1100, height: 760 };

/** Монтирует исходный Menu. Владелец оставляет ключ ветки открытым, меняя только хост. */
async function mount(page, scripts, profile) {
  await page.setContent('<!doctype html><main></main>');
  for (const script of scripts) await page.addScriptTag({ content: script });

  const version = await page.evaluate(profile => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useState } = React;
    const { owner, provider, mode = 'vertical', trigger = 'hover' } = profile;
    const theme = { token: { motion: false } };
    const events = [];
    let setHost;

    /** Публикует журнал без дополнительного рендера меню. */
    function record(event) {
      events.push(event);
      document.getElementById('submenu-gesture-events').textContent = JSON.stringify(events);
    }

    /** Монтирует новый хост из заданного обработчика владельца. */
    function changeHost(phase) {
      const fixture = document.getElementById('submenu-gesture-fixture');
      if (owner === phase && fixture.hasAttribute('data-host-armed')) setHost(true);
    }

    /** Читает назначение в документе того заголовка, который передал Trigger. */
    function lookup(anchor) {
      return anchor.ownerDocument.querySelector('[data-submenu-target]') ?? anchor.ownerDocument.body;
    }

    const items = [{
      key: 'branch', label: 'Branch', popupClassName: 'submenu-gesture-panel',
      children: [{ key: 'alpha', label: 'Alpha', 'data-submenu-row': 'alpha' }],
      onTitleMouseEnter: ({ key }) => {
        record(['enter', key]);
        changeHost('enter');
      },
      onTitleMouseLeave: ({ key }) => record(['leave', key]),
      onTitleClick: ({ key }) => {
        record(['title-click', key]);
        changeHost('click');
      }
    }, { key: 'beta', label: 'Beta' }];
    const props = {
      items, mode, triggerSubMenuAction: trigger, openKeys: ['branch'], defaultSelectedKeys: ['alpha'],
      subMenuOpenDelay: 0, subMenuCloseDelay: 0,
      ...(provider ? {} : { getPopupContainer: lookup }),
      onOpenChange: keys => record(['open', keys]),
      popupRender: origin => h('div', null, origin, h('input', {
        'data-submenu-draft': '', 'aria-label': 'Submenu draft', defaultValue: 'Initial submenu draft'
      }))
    };

    /** Оставляет Menu с прежними props и обновляет только окружающую разметку. */
    function Fixture() {
      const [moved, updateHost] = useState(false);
      setHost = updateHost;
      return h('section', {
        id: 'submenu-gesture-fixture', style: { position: 'fixed', top: 160, left: 100, width: 280 }
      }, h(antd.ConfigProvider, { theme, getPopupContainer: provider ? lookup : undefined },
        h(antd.Menu, props),
        (!moved || owner !== 'enter') && h('div', {
          id: 'submenu-host-one', 'data-submenu-host': '', 'data-submenu-target': moved ? undefined : ''
        }),
        (moved || !owner) && h('div', {
          id: 'submenu-host-two', 'data-submenu-host': '', 'data-submenu-target': moved ? '' : undefined
        })),
      h('output', { id: 'submenu-gesture-events' }, '[]'));
    }

    const root = ReactDOM.createRoot(document.querySelector('main'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, profile);
  assert.equal(version, antDesignReactReference.version);
}

/** Снимает одно действие в свежем документе с идентичностью исходной панели. */
async function record(browser, scripts, profile, move) {
  const { locale, timeZone: timezoneId } = antDesignReactReference;
  const page = await browser.newPage({ viewport, locale, timezoneId, reducedMotion: 'reduce' });
  const messages = [];
  page.on('pageerror', error => messages.push(error.message));
  page.on('console', message => {
    if (['warning', 'error'].includes(message.type())) messages.push(message.text());
  });

  // Retain the panel, draft and item for the entire gesture.
  async function observeGesture() {
    const panel = page.locator('.submenu-gesture-panel:visible');
    const { title, item, nodes } = await prepareSubmenuGesture(page, panel, profile);
    try {
      const before = await readSubmenuGesture(page, nodes);
      const beforeEvents = await readSubmenuGestureEvents(page);
      if (move) {
        await changeSubmenuTarget(page, profile);
        assert.deepEqual(await readSubmenuGesture(page, nodes), before);
        assert.deepEqual(await readSubmenuGestureEvents(page), beforeEvents);
      }

      await performSubmenuGesture(page, title, item, profile);
      const after = await readSubmenuGesture(page, nodes);
      const timeline = await readSubmenuGestureEvents(page);
      assert.deepEqual(messages, []);
      return { before, after, events: timeline.slice(beforeEvents.length) };
    }
    finally {
      await nodes.panel.dispose();
      await nodes.item.dispose();
      await nodes.draft.dispose();
    }
  }

  try {
    await mount(page, scripts, profile);
    return await observeGesture();
  }
  finally {
    await page.close();
  }
}

/** Проверяет повторяемость действия при стабильной и при переопределённой цели. */
async function capture(browser, scripts, profile) {
  try {
    const stationary = await record(browser, scripts, profile, false);
    const retargeted = await record(browser, scripts, profile, true);
    assert.deepEqual(await record(browser, scripts, profile, false), stationary);
    assert.deepEqual(await record(browser, scripts, profile, true), retargeted);
    return { id: profile.id, stationary, retargeted };
  }
  catch (error) {
    throw new Error(`Submenu gesture capture failed for ${profile.id}`, { cause: error });
  }
}

const output = process.argv[2];
assert.ok(output, 'Pass the reference output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const cases = [];
  for (const profile of submenuGestureProfiles) cases.push(await capture(browser, scripts, profile));
  const reference = { ...antDesignReactReference, browser: browser.version(), viewport, repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
