// Снимает порядок вызовов и видимые результаты holderRender в закреплённом Ant Design.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { holderViewport, observeHolderRender } from '../config-provider/global-holder-render-driver.ts';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';

/** Подключает в новом документе проверенный bundle и кнопки управления статическими вызовами. */
async function mount(page, scripts) {
  await page.setContent('<main id="root"><output id="holder-trace" hidden></output></main>');
  for (const script of scripts) {
    await page.addScriptTag({ content: script });
  }

  const version = await page.evaluate(() => {
    const { ConfigProvider, Modal } = antd;
    const scope = {
      key: 'scope', direction: 'rtl',
      locale: { locale: 'en', Modal: { okText: 'Scoped OK', cancelText: 'Scoped Cancel' } },
      theme: { token: { colorBgElevated: '#dbedf2', colorPrimary: '#9e205f' } }
    };
    const trace = [];
    const output = document.getElementById('holder-trace');
    let revision = 0;
    let first;
    let omitted;
    let dropped;
    let finish;

    /** Публикует события из очереди и callback в порядке их выполнения. */
    function record(...entry) {
      trace.push(entry);
      output.textContent = JSON.stringify(trace);
    }

    /** Оборачивает исходный React-узел собственным провайдером. */
    function initial(node) {
      const { type, title, open } = node.props;
      record('render', 'first', type, title, open, revision);
      return [[false, 0], React.createElement(ConfigProvider, scope, node)];
    }

    /** Сохраняет исходный узел либо возвращает одно из наблюдаемых пустых значений. */
    function replacement(node) {
      const { type, title, open } = node.props;
      record('render', 'replacement', type, title, open, revision);
      if (title === 'Omitted') {
        return null;
      }
      if (title === 'Zero') {
        return 0;
      }
      if (title === 'Drop on close' && !open) {
        return false;
      }

      return node;
    }

    /** Помечает события владельца панели с выключенными переходами. */
    function options(name, title) {
      return {
        title, content: 'Body', transitionName: '', maskTransitionName: '',
        afterClose: () => record('afterClose', name),
        afterOpenChange: open => record('visible', name, open),
        onCancel: () => record('cancel', name)
      };
    }

    /** Меняет общий провайдер между созданием вызова и рендером. */
    function start() {
      ConfigProvider.config({
        prefixCls: 'early', holderRender: initial, theme: { token: { motion: false } }
      });
      first = Modal.confirm({
        ...options('first', 'Initial'),
        onOk() {
          record('ok');
          return new Promise(resolve => { finish = resolve; });
        }
      });
      first.update({ title: 'Discarded' });
      first.update({ title: 'Coalesced' });
      ConfigProvider.config({
        prefixCls: 'late', iconPrefixCls: 'late-icons', holderRender: replacement
      });
      record('same task', trace.length, document.querySelectorAll('[role="dialog"]').length);
    }

    const commands = {
      start,
      /** Меняет вход замыкания без вызова update. */
      revise() {
        revision++;
        record('revision', revision);
      },
      /** Дописывает заголовок к настройкам первого окна. */
      rename: () => first.update({ title: 'Renamed' }),
      /** Завершает действие кнопки первого окна. */
      release: () => finish(),
      /** Создаёт вызов без видимой панели. */
      omit() { omitted = Modal.info(options('omitted', 'Omitted')); },
      /** Заменяет содержимое держателя числовым нулём. */
      zero: () => omitted.update({ title: 'Zero' }),
      /** Возвращает исходную панель. */
      show: () => omitted.update({ title: 'Restored' }),
      /** Удаляет панель результатом держателя при open: true. */
      hide: () => omitted.update({ title: 'Omitted' }),
      /** Завершает вызов, панель которого отсутствует. */
      destroy: () => omitted.destroy(),
      /** Открывает панель, которую держатель удалит при закрытии. */
      drop() { dropped = Modal.warning(options('dropped', 'Drop on close')); },
      /** Запрашивает закрытие условной панели. */
      'drop-close': () => dropped.destroy(),
      /** Отменяет вызов в том же стеке. */
      abandon() {
        Modal.error(options('abandoned', 'Abandoned')).destroy();
      },
      /** Показывает панель с Escape и обычными callback закрытия. */
      keyboard: () => Modal.info(options('keyboard', 'Keyboard'))
    };

    const root = document.getElementById('root');
    for (const [name, handler] of Object.entries(commands)) {
      const button = document.createElement('button');
      button.id = `holder-${name}`;
      button.textContent = name;
      button.onclick = handler;
      root.append(button);
    }

    return antd.version;
  });
  assert.equal(version, antDesignReactReference.version);
}

/** Проверяет полный сценарий в чистом документе и сохраняет все сообщения браузера. */
async function capture(browser, scripts) {
  const { locale, timeZone } = antDesignReactReference;
  const page = await browser.newPage({ viewport: holderViewport, locale, timezoneId: timeZone });
  const diagnostics = [];
  page.on('pageerror', error => diagnostics.push(error.message));
  page.on('console', message => {
    if (['error', 'warning'].includes(message.type())) diagnostics.push(message.text());
  });

  try {
    await mount(page, scripts);
    const result = await observeHolderRender(page);
    assert.deepEqual(diagnostics, []);
    return result;
  }
  finally {
    await page.close();
  }
}

const output = process.argv[2];
assert.ok(output, 'Pass the output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const result = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), result);
  const reference = {
    ...antDesignReactReference, viewport: holderViewport, browser: browser.version(), repeat: 2
  };
  writeFileSync(output, JSON.stringify({ reference, result }, null, 2) + '\n');
}
finally {
  await browser.close();
}
