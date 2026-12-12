// Фиксирует запросы на закрытие и смену контейнера в опубликованных пикерах Ant Design.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  dismissPicker, disposePickerDismissal, markPickerHost, pickerDismissIds, pickerDismissProfiles,
  preparePickerDismissal, readPickerDismissal
} from '../picker/picker-dismiss-host-driver.ts';

const viewport = { width: 1100, height: 760 };

/** Монтирует опубликованный пикер с управляемой видимостью и стабильной функцией поиска. */
async function mount(page, scripts, profile) {
  await page.setContent('<!doctype html><main></main>');
  for (const content of scripts) await page.addScriptTag({ content });

  const version = await page.evaluate(({ profile, ids }) => {
    const { React, ReactDOM, antd, dayjs } = window;
    const { createElement: h, useState } = React;
    const { family, host, action, accept, notify, sync } = profile;
    const range = family.endsWith('-range');
    const time = family.startsWith('time');
    const kind = time ? antd.TimePicker : antd.DatePicker;
    const picker = range ? kind.RangePicker : kind;
    const first = dayjs('2025-06-18T10:15:00');
    const last = dayjs(time ? '2025-06-18T11:15:00' : '2025-06-24T11:15:00');
    const theme = { token: { motion: false } };
    const events = [];
    let setMounted;
    let setSecond;
    let setOpen;

    /** Ищет помеченный контейнер в документе пикера. */
    function lookup(anchor) {
      if (!anchor) throw new Error('Missing picker selector');
      const document = anchor.ownerDocument;
      return document.querySelector('[data-picker-dismiss-target]') ?? document.body;
    }

    /** Записывает события вне цикла рендера React. */
    function record(event) {
      events.push(event);
      document.getElementById(ids.events).textContent = JSON.stringify(events);
    }

    /** Записывает запрос до изменения DOM, включая синхронный сценарий. */
    function request(next) {
      record(['open', next]);
      if (next) return;

      if (sync) ReactDOM.flushSync(updateOwner);
      else updateOwner();
    }

    /** Применяет изменения контейнера и управляемой видимости одним обновлением владельца. */
    function updateOwner() {
      if (host === 'mounted' || host === 'replaced') setSecond(true);
      if (accept === 'close') setOpen(false);
      if (accept === 'unmount') setMounted(false);
    }

    /** Даёт футеру черновик, по которому можно отличить перенос панели от её пересоздания. */
    function footer() {
      return h('input', { 'aria-label': 'Picker dismissal draft', defaultValue: 'Initial picker draft' });
    }

    const options = {
      defaultValue: range ? [first, last] : first,
      needConfirm: time || action === 'confirm',
      renderExtraFooter: footer,
      getPopupContainer: range ? undefined : lookup,
      onOpenChange: notify === false ? undefined : request,
      onOk: () => record(['ok']),
      onChange: () => record(['change']),
      onCalendarChange: () => record(['calendar'])
    };

    /** Монтирует контейнеры отдельно от панели и полей. */
    function Fixture() {
      const [open, commitOpen] = useState(true);
      const [mounted, commitMounted] = useState(true);
      const [second, commitSecond] = useState(false);
      setOpen = commitOpen;
      setMounted = commitMounted;
      setSecond = commitSecond;

      return h('section', { id: ids.fixture, style: { margin: 140 } },
        h(antd.ConfigProvider, { theme, getPopupContainer: range ? lookup : undefined },
          h('button', { id: ids.outside, type: 'button' }, 'Outside picker'),
          h('div', { id: ids.control }, mounted && h(picker, { ...options, open })),
          (!second || host !== 'replaced') && h('div', {
            id: ids.first, 'data-picker-dismiss-host': '',
            'data-picker-dismiss-target': second ? undefined : ''
          }),
          (second || host === 'passive') && h('div', {
            id: ids.second, 'data-picker-dismiss-host': '',
            'data-picker-dismiss-target': second ? '' : undefined
          })),
        h('output', { id: ids.events }, '[]'));
    }

    const root = ReactDOM.createRoot(document.querySelector('main'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, { profile, ids: pickerDismissIds });

  assert.equal(version, antDesignReactReference.version);
}

/** Фиксирует оба запроса с паузой после смены метки контейнера. */
async function readFrames(page, profile) {
  const elements = await preparePickerDismissal(page, profile);
  try {
    const initial = await readPickerDismissal(page, elements);
    if (profile.host === 'passive') {
      await markPickerHost(page, true);
      assert.deepEqual(await readPickerDismissal(page, elements), initial);
    }

    await dismissPicker(page, profile.action);
    const after = await readPickerDismissal(page, elements);
    let repeated;
    if (profile.action === 'escape' && (profile.host === 'same' || profile.host === 'passive')) {
      if (profile.host === 'passive') {
        await markPickerHost(page, false);
        assert.deepEqual(await readPickerDismissal(page, elements), after);
      }
      await dismissPicker(page, profile.action);
      repeated = await readPickerDismissal(page, elements);
    }

    return { id: profile.id, initial, after, repeated };
  }
  finally {
    await disposePickerDismissal(elements);
  }
}

/** Снимает один сценарий и проверяет диагностику оригинальной реализации. */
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
    throw new Error(`Picker dismissal capture failed for ${profile.id}`, { cause: error });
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
  for (const profile of pickerDismissProfiles) {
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
