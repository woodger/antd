// Записывает результат запроса закрытия, завершения или смены шага в официальном Tour.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  armTourRequestHost, getTourRequestAction, performTourRequest, prepareTourRequest,
  readTourRequest, releaseTourRequestNodes, tourRequestIds, tourRequestProfiles
} from '../tour/tour-request-host-driver.ts';

const viewport = { width: 1100, height: 760 };

/** Монтирует официальный Tour со стабильным getter и отдельно управляемыми хостами. */
async function mount(page, scripts, profile) {
  await page.setContent('<!doctype html><main></main>');
  for (const content of scripts) await page.addScriptTag({ content });

  const version = await page.evaluate(({ ids, profile }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useState } = React;
    const theme = { token: { motion: false } };
    const moveLayers = profile.part !== 'panel';
    const movePanel = profile.part !== 'layers' && profile.part !== 'mixed';
    const events = [];
    let commitOwner;

    /** Держит одну цель подсветки для всех шагов. */
    function target() {
      return document.getElementById(ids.anchor);
    }

    /** Позволяет выбрать один хост для маски и подсветки и отдельный для панели. */
    function lookup(anchor) {
      const doc = anchor?.ownerDocument ?? document;
      const marker = anchor ? 'panel' : 'layer';
      return doc.querySelector('[data-tour-request-' + marker + ']') ?? doc.body;
    }

    /** Записывает события без обновления React, чтобы отделить запись от реального коммита. */
    function record(event) {
      events.push(event);
      document.getElementById(ids.events).textContent = JSON.stringify(events);
    }

    /** Может выполнить полный синхронный рендер владельца прямо в обработчике. */
    function applyOwner(next) {
      if (profile.sync) ReactDOM.flushSync(() => commitOwner(next));
      else commitOwner(next);
    }

    /** Записывает запрос закрытия, сохраняя управляемую видимость по умолчанию. */
    function close(index) {
      record(['close', index]);
      if (!profile.commitOn) applyOwner();
    }

    /** Позволяет обновить контейнеры после вызова onClose. */
    function finish() {
      record(['finish']);
      if (profile.commitOn === 'finish') applyOwner();
    }

    /** Записывает предложенный индекс до обновления владельца. */
    function change(index) {
      record(['change', index]);
      if (!profile.commitOn) applyOwner(index);
    }

    /** Переносит хост после встроенных действий при нажатии Next или Finish. */
    function clickButton() {
      record(['button']);
      applyOwner();
    }

    const steps = Array.from({ length: profile.current === undefined ? 1 : 3 }, (_, index) => ({
      title: 'Controlled step ' + index,
      target,
      description: h('input', { 'aria-label': 'Tour request draft', defaultValue: 'Initial draft' }),
      ...(profile.commitOn === 'button' ? { nextButtonProps: { onClick: clickButton } } : {})
    }));

    /** Меняет только запрошенные хосты или управляемые значения. */
    function Fixture() {
      const [open, setOpen] = useState(true);
      const [current, setCurrent] = useState(profile.current);
      const [second, setSecond] = useState(false);
      const [mounted, setMounted] = useState(true);

      commitOwner = next => {
        if (profile.host === 'mount' || profile.host === 'replace') {
          setSecond(document.getElementById(ids.events).dataset.second === 'true');
        }
        if (profile.accept === 'step') setCurrent(next);
        if (profile.accept === 'close') setOpen(false);
        if (profile.accept === 'unmount') setMounted(false);
      };

      return h('section', { id: ids.fixture },
        h(antd.ConfigProvider, { theme }, h('div', { style: { margin: '190px 260px' } },
          h('button', { id: ids.anchor, type: 'button' }, 'Tour target'),
          mounted && h(antd.Tour, {
            open, current, steps,
            defaultOpen: profile.defaultOpen,
            defaultCurrent: profile.defaultCurrent,
            getPopupContainer: lookup,
            onClose: profile.unobserved ? undefined : close,
            onFinish: finish,
            onChange: change
          }))),
        (!second || profile.host !== 'replace') && h('div', {
          id: ids.first, 'data-tour-request-host': '',
          'data-tour-request-layer': !moveLayers || !second ? '' : undefined,
          'data-tour-request-panel': !movePanel || !second ? '' : undefined
        }),
        (second || profile.host === 'passive' || profile.part === 'mixed') && h('div', {
          id: ids.second, 'data-tour-request-host': '',
          'data-tour-request-layer': moveLayers && second ? '' : undefined,
          'data-tour-request-panel': movePanel && second ? '' : undefined
        }),
        h('output', { id: ids.events }, '[]'));
    }

    const root = ReactDOM.createRoot(document.querySelector('main'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, { ids: tourRequestIds, profile });
  assert.equal(version, antDesignReactReference.version);
}

/** Снимает одну пару кадров с исходным DOM и итогом после обработчиков. */
async function recordRequest(page, profile, index) {
  const action = getTourRequestAction(profile, index);
  const nodes = await prepareTourRequest(page, action, index);

  try {
    const before = await readTourRequest(page, nodes);
    await armTourRequestHost(page, profile, index === 0);
    assert.deepEqual(await readTourRequest(page, nodes), before);

    await performTourRequest(page, action, profile.keyboardButton);
    return { before, after: await readTourRequest(page, nodes) };
  }
  finally {
    await releaseTourRequestNodes(nodes);
  }
}

/** Проверяет первый и повторный запросы, сохраняя исходные диагностики React. */
async function capture(browser, scripts, profile) {
  const { locale, timeZone: timezoneId } = antDesignReactReference;
  const page = await browser.newPage({ viewport, locale, timezoneId, reducedMotion: 'reduce' });
  const errors = [];
  const diagnostics = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (['error', 'warning'].includes(message.type())) diagnostics.push(message.text());
  });

  try {
    await mount(page, scripts, profile);
    const requests = [await recordRequest(page, profile, 0)];
    if (!profile.accept) requests.push(await recordRequest(page, profile, 1));

    assert.deepEqual(errors, []);
    return { id: profile.id, requests, diagnostics };
  }
  catch (error) {
    throw new Error('Tour request capture failed for ' + profile.id, { cause: error });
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
  for (const profile of tourRequestProfiles) {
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
