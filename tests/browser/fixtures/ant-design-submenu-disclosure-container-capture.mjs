// Записывает хосты видимых и скрытых подменю из опубликованной сборки React.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  armDisclosureContainer, disclosureContainerProfiles, disposeDisclosureSurfaces,
  performDisclosureAction, prepareDisclosureContainer, readDisclosureContainer, repeatLeafHover
} from '../menu/submenu-disclosure-container-driver.ts';

const viewport = { width: 1100, height: 760 };

/** Монтирует Menu с неизменными items и getter на протяжении каждого сценария. */
async function mount(page, scripts, profile) {
  await page.setContent('<!doctype html><main></main>');
  for (const script of scripts) await page.addScriptTag({ content: script });

  const version = await page.evaluate(profile => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useState } = React;
    const { initial, keys, action, owner, force, nested, horizontal, provider, acceptKeys } = profile;
    const theme = { token: { motion: false } };
    const toggle = action === 'toggle-peer';
    const uncontrolled = toggle && !acceptKeys;
    const trigger = toggle || action === 'title-hover' || action === 'leaf-hover'
      ? 'click' : 'hover';
    let moveHost;
    let publishKeys;
    const events = [];

    /** Пишет timeline вне render, чтобы один callback не запускал дополнительное обновление. */
    function record(event) {
      events.push(event);
      document.getElementById('submenu-disclosure-events').textContent = JSON.stringify(events);
    }

    /** Сохраняет возможность только прямой смены атрибутов для контрольного жеста. */
    function ownerEvent(phase, key) {
      if (phase !== action || !owner) return;

      record([phase, key]);
      const fixture = document.getElementById('submenu-disclosure-fixture');
      if (!fixture.hasAttribute('data-host-armed')) return;

      if (owner === 'marker') {
        document.getElementById('disclosure-host-one').removeAttribute('data-disclosure-target');
        document.getElementById('disclosure-host-two').setAttribute('data-disclosure-target', '');
      }
      else {
        moveHost(true);
      }
    }

    /** Ищет назначение в документе заголовка, включая ранний вызов forceRender. */
    function lookup(anchor) {
      const root = anchor?.ownerDocument ?? document;
      return root.querySelector('[data-disclosure-target]') ?? root.body;
    }

    const peer = {
      key: 'branch-b', label: 'Branch B', popupClassName: 'disclosure-panel-b',
      children: [{ key: 'beta', label: 'Beta', 'data-disclosure-leaf': '' }],
      onTitleClick: ({ key }) => ownerEvent('title-click', key)
    };
    const first = {
      key: 'branch-a', label: 'Branch A', popupClassName: 'disclosure-panel-a',
      children: [{ key: 'alpha', label: 'Alpha', 'data-disclosure-leaf': '',
        onMouseEnter: ({ key }) => ownerEvent('leaf-hover', key) }, ...nested ? [peer] : []],
      onTitleClick: ({ key }) => ownerEvent('title-click', key),
      onTitleMouseEnter: ({ key }) => ownerEvent('title-hover', key)
    };
    const spacer = { key: 'spacer', label: 'Spacer', disabled: true, style: { height: '132px' } };
    const items = nested ? [first] : horizontal ? [first, peer] : [first, spacer, peer];
    const props = {
      items, mode: horizontal ? 'horizontal' : 'vertical', disabledOverflow: true,
      defaultSelectedKeys: ['alpha'], defaultOpenKeys: initial, forceSubMenuRender: force,
      triggerSubMenuAction: trigger, ...(provider ? {} : { getPopupContainer: lookup }),
      onOpenChange: next => {
        record(['open', next]);
        if (acceptKeys) publishKeys(next);
      },
      popupRender: origin => h('div', null, origin, h('input', {
        'aria-label': 'Disclosure draft', defaultValue: 'Initial draft'
      }))
    };

    /** Управляет раскрытием и контейнерами независимо от Menu. */
    function Fixture() {
      const [openKeys, setOpenKeys] = useState(initial);
      const [moved, setMoved] = useState(false);
      moveHost = setMoved;
      publishKeys = setOpenKeys;

      function publish() {
        setOpenKeys(action === 'same-keys' ? openKeys : [...keys ?? openKeys]);
      }

      return h('section', {
        id: 'submenu-disclosure-fixture', style: { position: 'fixed', top: 90, left: 100, width: 340 }
      }, h(antd.ConfigProvider, { theme, getPopupContainer: provider ? lookup : undefined },
        h(antd.Menu, { ...props, openKeys: uncontrolled ? undefined : openKeys }),
        (!moved || owner === 'retain') && h('div', { id: 'disclosure-host-one',
          'data-disclosure-host': '', 'data-disclosure-target': moved ? undefined : '' }),
        (moved || !owner || owner === 'marker') && h('div', { id: 'disclosure-host-two',
          'data-disclosure-host': '', 'data-disclosure-target': moved ? '' : undefined })),
      h('button', { id: 'publish-open-keys', type: 'button', onClick: publish }, 'Publish open keys'),
      h('button', { id: 'hide-visited-peer', type: 'button', onClick: () => setOpenKeys(['branch-a']) },
        'Hide visited branch'), h('output', { id: 'submenu-disclosure-events' }, '[]'));
    }

    const root = ReactDOM.createRoot(document.querySelector('main'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, profile);
  assert.equal(version, antDesignReactReference.version);
}

/** Снимает состояние одной пары поверхностей и проверяет отсутствие ошибок браузера. */
async function sample(browser, scripts, profile, move) {
  const { locale, timeZone: timezoneId } = antDesignReactReference;
  const page = await browser.newPage({ viewport, locale, timezoneId, reducedMotion: 'reduce' });
  const messages = [];
  page.on('pageerror', error => messages.push(error.message));
  page.on('console', message => {
    if (['warning', 'error'].includes(message.type())) messages.push(message.text());
  });

  // Keep both surfaces available through disclosure and any reentry.
  async function observeDisclosure() {
    const surfaces = await prepareDisclosureContainer(page, profile);
    try {
      const before = await readDisclosureContainer(page, surfaces);
      if (move) {
        await armDisclosureContainer(page, profile);
        assert.deepEqual(await readDisclosureContainer(page, surfaces), before);
      }

      await performDisclosureAction(page, profile);
      const after = await readDisclosureContainer(page, surfaces);
      let reentry;
      if (profile.action === 'leaf-hover') {
        await repeatLeafHover(page, profile);
        reentry = await readDisclosureContainer(page, surfaces);
      }
      assert.deepEqual(messages, []);
      return { before, after, ...reentry && { reentry } };
    }
    finally {
      await disposeDisclosureSurfaces(surfaces);
    }
  }

  try {
    await mount(page, scripts, profile);
    return await observeDisclosure();
  }
  finally {
    await page.close();
  }
}

/** Повторяет каждый сценарий со стабильным и переназначенным хостом. */
async function capture(browser, scripts, profile) {
  try {
    const stationary = await sample(browser, scripts, profile, false);
    const retargeted = await sample(browser, scripts, profile, true);
    assert.deepEqual(await sample(browser, scripts, profile, false), stationary);
    assert.deepEqual(await sample(browser, scripts, profile, true), retargeted);
    return { id: profile.id, stationary, retargeted };
  }
  catch (error) {
    throw new Error(`Submenu disclosure capture failed for ${profile.id}`, { cause: error });
  }
}

const output = process.argv[2];
assert.ok(output, 'Pass the reference output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const cases = [];
  for (const profile of disclosureContainerProfiles) cases.push(await capture(browser, scripts, profile));
  const reference = { ...antDesignReactReference, browser: browser.version(), viewport, repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
