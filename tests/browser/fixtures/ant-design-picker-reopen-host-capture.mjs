// Снимает жизнь закрытой панели в официальных сборках DatePicker и TimePicker.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  pickerReopenFooter, pickerReopenIds, pickerReopenProfiles, runPickerReopen
} from '../picker/picker-reopen-host-driver.ts';

const viewport = { width: 1130, height: 820 };

/** Монтирует владельца, который оставляет панель закрытой после запроса. */
async function mount(page, scripts, profile) {
  const ids = pickerReopenIds;
  await page.setContent(`<!doctype html><main></main><output id="${ids.requests}">[]</output>`
    + `<output hidden id="${ids.lookups}"></output>`);
  for (const content of scripts) await page.addScriptTag({ content });

  const version = await page.evaluate(({ ids, label, profile }) => {
    const { React, ReactDOM, antd, dayjs } = window;
    const { createElement: h, useState } = React;
    const { family, visited, update } = profile;
    const range = family.endsWith('-range');
    const time = family.startsWith('time');
    const kind = time ? antd.TimePicker : antd.DatePicker;
    const picker = range ? kind.RangePicker : kind;
    const initial = dayjs('2025-10-15T10:15:00');
    const final = time ? initial.add(2, 'hour') : initial.add(5, 'day');
    const defaultValue = range ? [initial, final] : initial;
    const theme = { token: { motion: false } };
    const requests = [];
    const trace = document.getElementById(ids.requests);
    const lookups = document.getElementById(ids.lookups);

    /** Измеряет вызовы стабильной функции, получающей корень пикера. */
    function lookup(anchor) {
      if (!anchor.classList.contains('ant-picker')) throw new Error('Missing picker root');
      const doc = anchor.ownerDocument;
      const host = doc.querySelector('[data-picker-reopen-target]') ?? doc.body;
      const calls = JSON.parse(lookups.textContent || '[]');
      const name = host.id || 'body';
      if (calls.at(-1) !== name) lookups.textContent = JSON.stringify([...calls, name]);
      return host;
    }

    /** Меняет ссылку на getter без изменения правил выбора контейнера. */
    function lookupAlternate(anchor) {
      return lookup(anchor);
    }

    /** Неуправляемое поле футера обнаруживает замену скрытой панели. */
    function renderExtraFooter() {
      return h('input', { 'aria-label': label, defaultValue: 'Initial picker footer' });
    }

    /** Держит props пикера стабильными при монтаже контейнера рядом с ним. */
    function Owner() {
      const [open, setOpen] = useState(visited);
      const [second, setSecond] = useState(false);
      const getter = update === 'release' && second ? undefined
        : update === 'getter' && second ? lookupAlternate : lookup;

      /** Завершает обновление DOM синхронно только в сценарии замены узла. */
      function request(next) {
        requests.push(next);
        trace.textContent = JSON.stringify(requests);
        if (!next) return;

        if (update === 'mount') setSecond(value => !value);
        if (update === 'replace') ReactDOM.flushSync(() => setSecond(value => !value));
      }

      return h(antd.ConfigProvider, { theme, getPopupContainer: range ? getter : undefined },
        h('section', { id: ids.fixture, style: { margin: 120 } },
          h('button', { id: ids.close, onClick: () => setOpen(false) }, 'Apply close'),
          h('button', { id: ids.open, onClick: () => setOpen(true) }, 'Apply open'),
          h('button', { id: ids.outside }, 'Outside picker'),
          h('button', { id: ids.switch, onClick: () => setSecond(value => !value) }, 'Switch lookup'),
          h('div', { id: ids.control }, h(picker, {
            open, defaultValue, needConfirm: time, renderExtraFooter,
            getPopupContainer: range ? undefined : getter, onOpenChange: request
          })),
          (update !== 'replace' || !second) && h('div', {
            id: ids.first, 'data-picker-reopen-host': '',
            'data-picker-reopen-target': second ? undefined : ''
          }),
          (second || update === 'passive') && h('div', {
            id: ids.second, 'data-picker-reopen-host': '',
            'data-picker-reopen-target': second ? '' : undefined
          })));
    }

    ReactDOM.flushSync(() => ReactDOM.createRoot(document.querySelector('main')).render(h(Owner)));
    return antd.version;
  }, { ids, label: pickerReopenFooter, profile });
  assert.equal(version, antDesignReactReference.version);
}

/** Воспроизводит один профиль с проверкой диагностики браузера. */
async function capture(browser, scripts, profile) {
  const { locale, timeZone: timezoneId } = antDesignReactReference;
  const page = await browser.newPage({ viewport, locale, timezoneId, reducedMotion: 'reduce' });
  page.setDefaultTimeout(8000);
  const diagnostics = [];
  page.on('pageerror', error => diagnostics.push(error.message));
  page.on('console', message => {
    if (['warning', 'error'].includes(message.type())) diagnostics.push(message.text());
  });

  try {
    await mount(page, scripts, profile);
    const observation = await runPickerReopen(page, profile);
    assert.deepEqual(diagnostics, []);
    return observation;
  }
  catch (error) {
    throw new Error('Picker reopen capture failed for ' + profile.id, { cause: error });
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
  for (const profile of pickerReopenProfiles) {
    const expected = await capture(browser, scripts, profile);
    assert.deepEqual(await capture(browser, scripts, profile), expected, profile.id);
    cases.push(expected);
  }
  const reference = { ...antDesignReactReference, viewport, browser: browser.version(), repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
