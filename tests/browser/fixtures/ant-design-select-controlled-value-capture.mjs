// Фиксирует выбор и callbacks при чередовании отказов и принятия value владельцем React Select.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  actControlledSelect, observeControlledSelect, selectControlledOptions, selectControlledProfiles
} from '../select-controlled-value.ts';

const viewport = { width: 1100, height: 760 };

/** Монтирует публичный Select с неизменным значением до явного принятия запроса. */
async function mount(page, scripts, profile) {
  await page.setContent('<!doctype html><main></main>');
  for (const script of scripts) await page.addScriptTag({ content: script });

  const version = await page.evaluate(({ profile, options }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useRef, useState } = React;
    const theme = { token: { motion: false } };

    /** Записывает запросы, не меняя value при отказе. */
    function Fixture() {
      const [value, setValue] = useState(profile.initial);
      const [events, setEvents] = useState([]);
      const accept = useRef(false);

      /** Сохраняет порядок публичных callbacks в журнале владельца. */
      function record(...event) {
        setEvents(previous => [...previous, event]);
      }

      /** Принимает предложенное значение после команды владельца. */
      function change(next) {
        record('change', next);
        if (accept.current) {
          setValue(next);
          accept.current = false;
        }
      }

      return h('form', { id: 'select-controlled-value-fixture' },
        h(antd.ConfigProvider, { theme }, h(antd.Select, {
          id: 'controlled-value-editor', mode: profile.mode, labelInValue: profile.labelInValue,
          value, options, showSearch: true, virtual: false, allowClear: true, style: { width: 240 },
          onChange: change, onSelect: next => record('select', next),
          onDeselect: next => record('deselect', next), onClear: () => record('clear')
        })),
        h('button', {
          type: 'button', id: 'controlled-value-accept', onClick: () => { accept.current = true; }
        }, 'Accept next'),
        h('output', { id: 'controlled-value-owner' }, JSON.stringify(value ?? null)),
        h('output', { id: 'controlled-value-events' }, JSON.stringify(events)));
    }

    const root = ReactDOM.createRoot(document.querySelector('main'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, { profile, options: selectControlledOptions(profile.mode) });
  assert.equal(version, antDesignReactReference.version);
}

/** Даёт React и позиционированию списка завершить работу после жеста. */
async function observe(page) {
  await page.evaluate(() => new Promise(resolve =>
    requestAnimationFrame(() => requestAnimationFrame(resolve))));
  return page.evaluate(observeControlledSelect);
}

/** Записывает видимые кадры и исходную диагностику для подписи владельца. */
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
    const initial = await observe(page);
    const frames = [];
    for (const action of profile.actions) {
      await actControlledSelect(page, action);
      frames.push({ action, state: await observe(page) });
    }

    const expectedDiagnostics = profile.labelInValue
      ? ['Warning: `label` of `value` is not same as `label` in Select options.']
      : [];
    assert.deepEqual(diagnostics, expectedDiagnostics);
    return { id: profile.id, initial, frames, diagnostics };
  }
  finally {
    await page.close();
  }
}

/** Повторяет сценарий и привязывает ошибку наблюдения к его имени. */
async function captureRepeated(browser, scripts, profile) {
  try {
    const initial = await capture(browser, scripts, profile);
    const repeated = await capture(browser, scripts, profile);

    assert.deepEqual(repeated, initial);
    return initial;
  }
  catch (error) {
    throw new Error(`Select controlled value capture failed for ${profile.id}`, { cause: error });
  }
}

const output = process.argv[2];
assert.ok(output, 'Pass the reference output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const cases = [];
  for (const profile of selectControlledProfiles) {
    cases.push(await captureRepeated(browser, scripts, profile));
  }

  const reference = { ...antDesignReactReference, browser: browser.version(), viewport, repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
