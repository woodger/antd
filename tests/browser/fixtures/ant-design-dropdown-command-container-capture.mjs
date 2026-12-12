// Снимает выбор и снятие выбора в Dropdown с переносом открытого меню между хостами.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  activateDropdownCommand, changeCommandMarker, dropdownCommandProfiles,
  openDropdownCommand, readDropdownCommand
} from '../dropdown/dropdown-command-container-driver.ts';

const viewport = { width: 1100, height: 760 };

/** Монтирует Dropdown с постоянными menu и getter, а хостом управляет отдельно. */
async function mount(page, scripts, profile, retarget) {
  await page.setContent('<!doctype html><main></main>');
  for (const script of scripts) await page.addScriptTag({ content: script });

  const version = await page.evaluate(({ profile, retarget }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useState } = React;
    const { change, close, provider, replace, cancel, fixedSelection } = profile;
    const theme = { token: { motion: false } };
    const events = [];
    let setHost;
    let setVisibility;

    /** Находит текущую цель в документе триггера. */
    function lookup(anchor) {
      const document = anchor.ownerDocument;
      return document.querySelector('[data-command-target]') ?? document.body;
    }

    /** Публикует событие во внешний журнал без дополнительного рендера Dropdown. */
    function record(event) {
      events.push(event);
      document.getElementById('command-container-events').textContent = JSON.stringify(events);
    }

    /** Меняет хост в указанной сценарием фазе команды. */
    function moveHost(phase) {
      if (retarget && change === phase) setHost(true);
    }

    /** Удерживает контролируемый Dropdown открытым при запросе закрытия от меню. */
    function onOpenChange(next, { source }) {
      record(['open', next, source]);
      if (close === 'reject' && (next || source === 'trigger')) setVisibility(next);
      if (!next && source === 'menu') moveHost('close');
    }

    const initialSelection = change === 'deselect' ? ['alpha'] : [];
    const menu = {
      items: [{
        key: 'alpha', label: 'Alpha', 'data-command-key': 'alpha',
        onClick: ({ key, domEvent }) => {
          record(['item', key]);
          moveHost('item');
          if (cancel) domEvent.preventDefault();
        }
      }, { key: 'beta', label: 'Beta', 'data-command-key': 'beta' }],
      selectable: true, multiple: !close, defaultSelectedKeys: initialSelection,
      selectedKeys: fixedSelection ? initialSelection : undefined,
      onClick: ({ key }) => {
        record(['click', key]);
        moveHost('click');
      },
      onSelect: ({ key, selectedKeys }) => {
        record(['select', key, selectedKeys]);
        moveHost('select');
      },
      onDeselect: ({ key, selectedKeys }) => {
        record(['deselect', key, selectedKeys]);
        moveHost('deselect');
      }
    };
    const props = {
      menu, trigger: ['click'], onOpenChange,
      classNames: { root: 'command-container-panel' },
      getPopupContainer: provider ? undefined : lookup
    };
    const anchor = h('button', { type: 'button' }, 'Commands');

    /** Меняет ветку хоста отдельным обновлением владельца. */
    function Fixture() {
      const [moved, updateHost] = useState(false);
      const [open, updateOpen] = useState(false);
      setHost = updateHost;
      setVisibility = updateOpen;

      return h('section', { style: { padding: 100 } },
        h(antd.ConfigProvider, { theme, getPopupContainer: provider ? lookup : undefined },
          h(antd.Dropdown, { ...props, open: close === 'reject' ? open : undefined }, anchor),
          (!moved || !replace) && h('div', {
            id: 'command-host-one', 'data-command-host': '', 'data-command-target': moved ? undefined : ''
          }),
          (moved || change === 'marker') && h('div', {
            id: 'command-host-two', 'data-command-host': '', 'data-command-target': moved ? '' : undefined
          })),
        h('output', { id: 'command-container-events' }, '[]'));
    }

    const root = ReactDOM.createRoot(document.querySelector('main'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, { profile, retarget });
  assert.equal(version, antDesignReactReference.version);
}

/** Снимает исходную панель, команды и конечное состояние в отдельном документе. */
async function record(browser, scripts, profile, retarget) {
  const { locale, timeZone: timezoneId } = antDesignReactReference;
  const page = await browser.newPage({ viewport, locale, timezoneId, reducedMotion: 'reduce' });
  const messages = [];
  page.on('pageerror', error => messages.push(error.message));
  page.on('console', message => {
    if (['warning', 'error'].includes(message.type())) messages.push(message.text());
  });

  // Compare the panel and item across the command before releasing both handles.
  async function observeCommand() {
    const panel = page.locator('.command-container-panel:visible');
    const { item, nodes } = await openDropdownCommand(page, panel);
    try {
      const before = await readDropdownCommand(page, nodes);
      if (retarget && profile.change === 'marker') {
        await changeCommandMarker(page);
        assert.deepEqual(await readDropdownCommand(page, nodes), before);
      }

      await activateDropdownCommand(page, item, profile);
      if (profile.close === 'accept') await panel.waitFor({ state: 'hidden' });
      const after = await readDropdownCommand(page, nodes);
      assert.deepEqual(messages, []);
      return { before, after };
    }
    finally {
      await nodes.panel.dispose();
      await nodes.item.dispose();
    }
  }

  try {
    await mount(page, scripts, profile, retarget);
    return await observeCommand();
  }
  finally {
    await page.close();
  }
}

/** Проверяет воспроизводимость перехода и его контроля с прежним контейнером. */
async function capture(browser, scripts, profile) {
  try {
    const stationary = await record(browser, scripts, profile, false);
    const retargeted = await record(browser, scripts, profile, true);
    assert.deepEqual(await record(browser, scripts, profile, false), stationary);
    assert.deepEqual(await record(browser, scripts, profile, true), retargeted);
    return { id: profile.id, stationary, retargeted };
  }
  catch (error) {
    throw new Error(`Dropdown command container capture failed for ${profile.id}`, { cause: error });
  }
}

const output = process.argv[2];
assert.ok(output, 'Pass the reference output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const cases = [];
  for (const profile of dropdownCommandProfiles) cases.push(await capture(browser, scripts, profile));
  const reference = { ...antDesignReactReference, browser: browser.version(), viewport, repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
