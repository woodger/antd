// Снимает открытие и повторные жесты с прежней целью и с другим хостом.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  changePointDestination, leavePointTrigger, moveWithinPointTrigger,
  openPointContainer, pointContainerProfiles, preparePointNodes,
  readPointContainer, readPointEvents, scrollPointDestination
} from '../popup-point-container.ts';

const viewport = { width: 1100, height: 760 };

/** Монтирует исходный компонент со стабильными опциями и внешним журналом. */
async function mount(page, scripts, profile) {
  await page.setContent('<!doctype html><main></main>');
  for (const script of scripts) await page.addScriptTag({ content: script });

  const version = await page.evaluate(profile => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useState } = React;
    const { family, destination, provider, point, draft: editable, trigger = 'contextMenu' } = profile;
    const theme = { token: { motion: false } };
    const menu = { items: [{ key: 'open', label: 'Open file' }] };
    const events = [];
    const draft = h('input', { type: 'text', 'aria-label': 'Context draft',
      defaultValue: 'Initial draft', 'data-context-draft': '' });

    /** Находит цель в документе, включая подготовленный тестом ShadowRoot. */
    function lookup(anchor) {
      const doc = anchor.ownerDocument;
      const shadow = doc.getElementById('point-shadow-owner')?.shadowRoot;
      return doc.querySelector('[data-point-target]')
        ?? shadow?.querySelector('[data-point-target]') ?? doc.body;
    }

    /** Записывает публичное событие без перерендера владельца. */
    function record(open, info) {
      events.push(family === 'Dropdown' ? [open, info.source] : [open]);
      document.getElementById('point-container-events').textContent = JSON.stringify(events);
    }

    /** Создаёт контейнер с прокруткой только для сценария проверки ShadowRoot. */
    function host(id, active) {
      const scroll = destination === 'shadow';
      return h('div', {
        id, 'data-point-host': '', 'data-point-target': active ? '' : undefined,
        style: scroll ? { height: 74, overflowY: 'auto' } : undefined
      }, scroll ? h('div', { style: { height: 160 } }) : undefined);
    }

    /** Монтирует цель из обработчика триггера в том же обновлении, что и новая точка. */
    function Fixture() {
      const [mounted, setMounted] = useState(false);

      /** Реагирует на подготовленный жест открытия. */
      function mountTarget() {
        const root = document.getElementById('popup-point-container-fixture');
        if (!root.hasAttribute('data-mount-on-trigger')) return;
        root.removeAttribute('data-mount-on-trigger');
        setMounted(true);
      }

      const anchor = h('button', {
        type: 'button', id: 'point-container-trigger', style: { display: 'block', width: 240, height: 48 },
        onContextMenu: trigger === 'contextMenu' ? mountTarget : undefined,
        onPointerEnter: profile.mountOn === 'pointerenter' ? mountTarget : undefined,
        onMouseEnter: profile.mountOn === 'mouseenter' ? mountTarget : undefined,
        onMouseDown: event => { if (editable && event.button === 2) event.preventDefault(); }
      }, 'File actions');
      const props = {
        trigger: [trigger], placement: 'bottomLeft', arrow: false,
        classNames: { root: 'point-container-panel' },
        ...(point === undefined ? {} : { alignPoint: point }),
        ...(trigger === 'hover' ? { hideAction: [], mouseEnterDelay: profile.enterDelay ?? 0 } : {}),
        getPopupContainer: provider ? undefined : lookup,
        onOpenChange: family === 'Dropdown' ? record : open => record(open)
      };
      if (family === 'Dropdown') {
        props.menu = menu;
        if (editable) props.popupRender = () => draft;
      }
      else {
        props.title = 'Available actions';
        props.hideAction = [];
        if (family === 'Popover') props.content = editable ? draft : 'Options';
      }

      const fixtureStyle = { position: 'fixed', top: 160, left: 100, right: 100 };
      return h('section', { id: 'popup-point-container-fixture', style: fixtureStyle },
        h(antd.ConfigProvider, { theme, getPopupContainer: provider ? lookup : undefined },
          h(antd[family], props, anchor),
          (destination !== 'replaced' || !mounted) && host('point-host-one', !mounted),
          (mounted || destination === 'shadow' || destination === undefined)
            && host('point-host-two', mounted),
          destination === 'shadow' && h('div', { id: 'point-shadow-owner' }),
          h('output', { id: 'point-container-events' })));
    }

    const root = ReactDOM.createRoot(document.querySelector('main'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, profile);
  assert.equal(version, antDesignReactReference.version);
}

/** Измеряет жест открытия, удержание панели и подписку на фактическую цель прокрутки. */
async function measure(page, profile, move) {
  const panel = page.locator('.point-container-panel').filter({ visible: true });
  if (profile.firstOpen && move) await changePointDestination(page, profile);
  await openPointContainer(page, true, profile);
  await panel.waitFor();
  const nodes = await preparePointNodes(panel, profile);

  try {
    let before = null;
    if (!profile.firstOpen) {
      before = await readPointContainer(panel, nodes);
      if (move) await changePointDestination(page, profile);
      await moveWithinPointTrigger(page);
      assert.deepEqual(await readPointContainer(panel, nodes), before);

      if (profile.trigger === 'hover') {
        await leavePointTrigger(page);
        assert.deepEqual(await readPointContainer(panel, nodes), before);
      }
      await openPointContainer(page, false, profile);
    }
    const after = await readPointContainer(panel, nodes);
    let scroll = null;
    if (move && profile.destination === 'shadow') {
      await scrollPointDestination(page, '#point-host-one');
      const former = await readPointContainer(panel, nodes);
      assert.deepEqual(former, after);
      await scrollPointDestination(page, '#point-host-shadow');
      await panel.waitFor({ state: 'hidden' });
      scroll = { former, events: await readPointEvents(page) };
    }
    return { before, after, scroll };
  }
  finally {
    await nodes.panel.dispose();
    await nodes.draft?.dispose();
  }
}

/** Снимает один запуск в отдельном документе и проверяет диагностику. */
async function record(browser, scripts, profile, move) {
  const { locale, timeZone: timezoneId } = antDesignReactReference;
  const page = await browser.newPage({ viewport, locale, timezoneId, reducedMotion: 'reduce' });
  const messages = [];
  page.on('pageerror', error => messages.push(error.message));
  page.on('console', message => {
    if (['warning', 'error'].includes(message.type())) messages.push(message.text());
  });

  try {
    await mount(page, scripts, profile);
    const result = await measure(page, profile, move);
    const expected = move && profile.destination === 'shadow'
      ? ['Warning: trigger element and popup element should in same shadow root.']
      : [];
    assert.deepEqual(messages, expected);
    return { ...result, diagnostics: messages };
  }
  finally {
    await page.close();
  }
}

/** Повторяет контрольный жест и смену цели, сохраняя оба исходных наблюдения. */
async function capture(browser, scripts, profile) {
  try {
    const stationary = await record(browser, scripts, profile, false);
    const retargeted = await record(browser, scripts, profile, true);
    const stationaryReplay = await record(browser, scripts, profile, false);
    const retargetedReplay = await record(browser, scripts, profile, true);

    assert.deepEqual(stationaryReplay, stationary);
    assert.deepEqual(retargetedReplay, retargeted);
    assert.notEqual(retargeted.after.host, stationary.after.host);
    return { id: profile.id, stationary, retargeted };
  }
  catch (error) {
    throw new Error(`Popup point container capture failed for ${profile.id}`, { cause: error });
  }
}

const output = process.argv[2];
assert.ok(output, 'Pass the reference output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const cases = [];
  for (const profile of pointContainerProfiles) cases.push(await capture(browser, scripts, profile));
  const reference = { ...antDesignReactReference, browser: browser.version(), viewport, repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
