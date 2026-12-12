// Снимает смену контейнера во время закрытия в опубликованных пикерах Ant Design.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import { installTreeSelectMotionClock } from '../tree-select-motion-metrics.ts';
import {
  observePickerLeaveHost, pickerLeaveHostClass, pickerLeaveHostCss, pickerLeaveHostFooter,
  pickerLeaveHostIds, pickerLeaveHostMotion, pickerLeaveHostProfiles
} from '../picker/picker-leave-host-driver.ts';

const viewport = { width: 1150, height: 850 };

/** Монтирует владельца с теми же настройками закрытия и поиска контейнера. */
async function mount(page, scripts, profile) {
  const ids = pickerLeaveHostIds;
  await page.setContent(`<!doctype html><main></main><output id="${ids.requests}"></output>`
    + `<output hidden id="${ids.lookups}"></output><output hidden id="${ids.footers}"></output>`);
  await page.addStyleTag({ content: pickerLeaveHostCss });
  await page.evaluate(installTreeSelectMotionClock);
  for (const script of scripts) await page.addScriptTag({ content: script });

  const version = await page.evaluate(({ ids, motionName, panelClass, footerLabel, profile }) => {
    const { React, ReactDOM, antd, dayjs } = window;
    const { createElement: h, useLayoutEffect, useRef, useState } = React;
    const { family, change, motion, removeFirst, firstOpenHost } = profile;
    const range = family.endsWith('-range');
    const time = family.startsWith('time');
    const kind = time ? antd.TimePicker : antd.DatePicker;
    const picker = range ? kind.RangePicker : kind;
    const start = dayjs('2025-10-15T10:15:00');
    const end = start.add(time ? 2 : 5, time ? 'hour' : 'day');
    const defaultValue = range ? [start, end] : start;
    const classNames = { popup: { root: panelClass } };
    const theme = { token: { motion: motion !== false } };

    /** Фиксирует публичные вызовы и эффекты футера вне жизненного цикла разметки. */
    function record(id, value, unique = false) {
      const trace = document.getElementById(id);
      const entries = JSON.parse(trace.textContent || '[]');
      if (!unique || entries.at(-1) !== value) {
        trace.textContent = JSON.stringify([...entries, value]);
      }
    }

    /** Возвращает контейнер для фактического корня пикера. */
    function lookup(anchor) {
      if (!anchor.classList.contains('ant-picker')) throw new Error('Missing picker root');
      const doc = anchor.ownerDocument;
      const target = doc.querySelector('[data-picker-leave-target]') ?? doc.body;
      record(ids.lookups, target.id || 'body', true);
      return target;
    }

    /** Даёт новое значение настройки при прежних правилах поиска. */
    function lookupAlternate(anchor) {
      return lookup(anchor);
    }

    /** Записывает фактического предка футера в момент монтажа и очистки. */
    function Footer() {
      const input = useRef(null);
      useLayoutEffect(() => {
        const node = input.current;
        const hostSelector = '[data-picker-leave-host]';
        record(ids.footers, `mount:${node.closest(hostSelector)?.id ?? 'default'}`);
        return () => record(ids.footers, `unmount:${node.closest(hostSelector)?.id ?? 'default'}`);
      }, []);
      return h('input', { ref: input, 'aria-label': footerLabel, defaultValue: 'Initial picker footer' });
    }

    /** Сохраняет тип пользовательского футера между рендерами API. */
    function renderExtraFooter() {
      return h(Footer);
    }

    /** Меняет опубликованные props в том же обновлении или посреди подтверждённого выхода. */
    function Owner() {
      const [open, setOpen] = useState(!firstOpenHost);
      const [hostMounted, setHostMounted] = useState(!firstOpenHost);
      const [changed, setChanged] = useState(false);
      const moved = changed && change !== 'stable' && change !== 'release';
      const getter = changed && change === 'release' ? undefined
        : changed && (change === 'stable' || change === 'leave') ? lookupAlternate : lookup;

      /** Закрывает панель, включая одновременную смену назначения. */
      function close() {
        if (change === 'close') setChanged(true);
        setOpen(false);
      }

      /** Создаёт контейнер в том же обновлении владельца, что и первое открытие. */
      function reopen() {
        setHostMounted(true);
        setOpen(true);
      }

      /** Применяет только запрос закрытия, вызванный действием пользователя. */
      function onOpenChange(next) {
        record(ids.requests, next);
        if (!next) close();
      }

      const firstHost = hostMounted && (!moved || !removeFirst) && h('div', {
        id: ids.first, 'data-picker-leave-host': '',
        'data-picker-leave-target': moved ? undefined : ''
      });
      return h(antd.ConfigProvider, { theme, getPopupContainer: range ? getter : undefined },
        h('section', { id: ids.fixture, style: { margin: 120 } },
          h('button', { id: ids.close, onClick: close }, 'Apply close'),
          h('button', { id: ids.change, onClick: () => setChanged(true) }, 'Update container'),
          h('button', { id: ids.reopen, onClick: reopen }, 'Apply open'),
          h('button', { id: ids.outside }, 'Outside picker'),
          firstOpenHost === 'before' && firstHost,
          h('div', { id: ids.control }, h(picker, {
            open, defaultValue, transitionName: motionName, classNames, onOpenChange,
            getPopupContainer: range ? undefined : getter, renderExtraFooter
          })),
          firstOpenHost !== 'before' && firstHost,
          moved && h('div', {
            id: ids.second, 'data-picker-leave-host': '', 'data-picker-leave-target': ''
          })));
    }

    ReactDOM.flushSync(() => ReactDOM.createRoot(document.querySelector('main')).render(h(Owner)));
    return antd.version;
  }, {
    ids, motionName: pickerLeaveHostMotion, panelClass: pickerLeaveHostClass,
    footerLabel: pickerLeaveHostFooter, profile
  });
  assert.equal(version, antDesignReactReference.version);
}

/** Проверяет одну независимую страницу, включая диагностику опубликованной сборки. */
async function capture(browser, scripts, profile) {
  const { locale, timeZone: timezoneId } = antDesignReactReference;
  const page = await browser.newPage({ viewport, locale, timezoneId });
  page.setDefaultTimeout(8000);
  const diagnostics = [];
  page.on('pageerror', error => diagnostics.push(error.message));
  page.on('console', message => {
    if (['warning', 'error'].includes(message.type())) diagnostics.push(message.text());
  });
  try {
    await mount(page, scripts, profile);
    const result = await observePickerLeaveHost(page, profile);
    assert.deepEqual(diagnostics, []);
    return result;
  }
  catch (error) {
    throw new Error('Picker leave capture failed for ' + profile.id, { cause: error });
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
  for (const profile of pickerLeaveHostProfiles) {
    const captured = await capture(browser, scripts, profile);
    assert.deepEqual(await capture(browser, scripts, profile), captured, profile.id);
    cases.push(captured);
  }
  const reference = { ...antDesignReactReference, viewport, browser: browser.version(), repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
