// Записывает выбор контейнера официальным ColorPicker после запросов владельцу.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  armPaletteRequest,
  capturePaletteRequestNodes,
  paletteRequestDraftLabel,
  paletteRequestIds,
  paletteRequestProfiles,
  performPaletteRequest,
  preparePaletteRequest,
  readPaletteRequest,
  releasePaletteRequestNodes
} from '../color-picker/color-picker-request-host-driver.ts';

const viewport = { width: 1100, height: 760 };

/** Монтирует опубликованную палитру с одинаковым пользовательским триггером. */
async function mount(page, scripts, profile) {
  await page.setContent(`<!doctype html><main></main><output id="${paletteRequestIds.lookedUp}">false</output>`);
  for (const script of scripts) await page.addScriptTag({ content: script });

  const version = await page.evaluate(({ ids, profile, draftLabel }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useState } = React;
    const theme = { token: { motion: false } };
    const events = [];
    let commitOwner;

    /** Выбирает хост по DOM-метке, сохраняя идентичность getter. */
    function lookup(anchor) {
      document.getElementById(ids.lookedUp).textContent = 'true';
      const doc = anchor?.ownerDocument ?? document;
      return doc.querySelector('[data-palette-request-target]') ?? doc.body;
    }

    /** Записывает предложение до реакции владельца в том же обработчике. */
    function request(next) {
      const log = document.getElementById(ids.events);
      events.push(next);
      log.textContent = JSON.stringify(events);
      const second = log.dataset.second === 'true';
      if (profile.sync) ReactDOM.flushSync(() => commitOwner(next, second));
      else commitOwner(next, second);
    }

    /** Даёт проверке поле, жизненный цикл которого принадлежит палитре. */
    function panelRender(panel) {
      return h(React.Fragment, null,
        h('input', { 'aria-label': draftLabel, defaultValue: 'Initial draft' }), panel);
    }

    /** Управляет входными значениями и может сменить хост без изменения этих значений. */
    function Fixture() {
      const [open, setOpen] = useState(!['accepted-open', 'never-opened'].includes(profile.phase));
      const [format, setFormat] = useState('hex');
      const [second, setSecond] = useState(false);
      const [mounted, setMounted] = useState(true);
      const trigger = profile.action === 'leave' || profile.action === 'enter' ? 'hover' : 'click';

      commitOwner = (next, newHost) => {
        if (profile.host === 'mount' || profile.host === 'replace') setSecond(newHost);
        if (profile.accept === 'visibility') setOpen(next);
        if (profile.accept === 'format') setFormat(next);
        if (profile.accept === 'unmount') setMounted(false);
      };

      return h('section', { id: ids.fixture },
        h(antd.ConfigProvider, { theme, getPopupContainer: profile.provider ? lookup : undefined },
          h('div', { style: { margin: '125px 220px' } },
            h('button', { id: ids.outside, type: 'button' }, 'Outside'),
            h('button', {
              id: ids.toggle, type: 'button', onClick: () => setOpen(!open)
            }, 'Toggle owned open'),
            mounted && h(antd.ColorPicker, {
              open, format, defaultFormat: profile.defaultFormat, value: '#1358ad', trigger,
              getPopupContainer: profile.provider ? undefined : lookup,
              panelRender, onOpenChange: request, onFormatChange: request
            }, h('button', { id: ids.trigger, type: 'button' }, 'Color picker')))),
        (!second || profile.host !== 'replace') && h('div', {
          id: ids.first, 'data-palette-request-host': '',
          'data-palette-request-target': second ? undefined : ''
        }),
        (second || profile.host === 'passive') && h('div', {
          id: ids.second, 'data-palette-request-host': '',
          'data-palette-request-target': second ? '' : undefined
        }),
        h('output', { id: ids.events }, '[]'));
    }

    const root = ReactDOM.createRoot(document.querySelector('main'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, { ids: paletteRequestIds, profile, draftLabel: paletteRequestDraftLabel });
  assert.equal(version, antDesignReactReference.version);
}

/** Измеряет положение и состояние палитры до и после события. */
async function recordRequest(page, profile, index) {
  const nodes = await capturePaletteRequestNodes(page, profile, index);
  try {
    const before = await readPaletteRequest(page, nodes);
    await armPaletteRequest(page, profile, index);
    assert.deepEqual(await readPaletteRequest(page, nodes), before);

    await performPaletteRequest(page, profile.action, before.events.length);
    return { before, after: await readPaletteRequest(page, nodes) };
  }
  finally {
    await releasePaletteRequestNodes(nodes);
  }
}

/** Проверяет первый и повторный запросы с исходной диагностикой React. */
async function capture(browser, scripts, profile) {
  const { locale, timeZone: timezoneId } = antDesignReactReference;
  const page = await browser.newPage({ viewport, locale, timezoneId, reducedMotion: 'reduce' });
  const errors = [];
  const diagnostics = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (['warning', 'error'].includes(message.type())) diagnostics.push(message.text());
  });

  try {
    await mount(page, scripts, profile);
    await preparePaletteRequest(page, profile);
    const requests = [await recordRequest(page, profile, 0)];
    if (!profile.accept && profile.action !== 'enter') {
      requests.push(await recordRequest(page, profile, 1));
    }
    assert.deepEqual(errors, []);
    return { id: profile.id, requests, diagnostics };
  }
  catch (error) {
    throw new Error('ColorPicker request capture failed for ' + profile.id, { cause: error });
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
  for (const profile of paletteRequestProfiles) {
    const sample = await capture(browser, scripts, profile);
    assert.deepEqual(await capture(browser, scripts, profile), sample, profile.id);
    cases.push(sample);
  }
  const reference = { ...antDesignReactReference, viewport, browser: browser.version(), repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
