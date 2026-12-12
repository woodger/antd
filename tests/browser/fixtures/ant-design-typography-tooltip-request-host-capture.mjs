// Снимает ответы штатной подсказки React на запросы видимости Typography.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import { lifecycleText } from '../typography/typography-tooltip-lifecycle-driver.ts';
import {
  armEllipsisRequest,
  captureEllipsisRequestNodes,
  ellipsisRequestDraftName,
  ellipsisRequestIds,
  ellipsisRequestPanelClass,
  ellipsisRequestProfiles,
  openEllipsisRequest,
  performEllipsisRequest,
  readEllipsisRequest,
  releaseEllipsisRequestNodes,
  requestsEllipsisOpen
} from '../typography/typography-tooltip-request-host-driver.ts';

const viewport = { width: 1090, height: 740 };

/** Монтирует исходный Typography.Text с управляемой подсказкой. */
function mount({ ids, profile, text, draftName, panelClass }) {
  const { React, ReactDOM, antd } = window;
  const h = React.createElement;
  const theme = { token: { motion: false } };
  const data = [];
  const log = document.getElementById(ids.log);
  const title = h('input', { 'aria-label': draftName, defaultValue: 'Initial draft' });
  const trigger = profile.action === 'leave' ? 'hover' : profile.action === 'focus' ? 'focus' : 'click';
  let updateOwner;

  /** Запоминает выбранный хост, даже если React сразу освобождает скрытое содержимое. */
  function lookup(anchor) {
    const document = anchor?.ownerDocument ?? globalThis.document;
    const host = document.querySelector('[data-ellipsis-request-target]') ?? document.body;
    document.getElementById(ids.resolvedHost).textContent = host.id || 'body';
    return host;
  }

  /** Записывает запрос и применяет выбранное изменение владельца. */
  function request(next) {
    data.push(next);
    log.textContent = JSON.stringify(data);
    const second = log.dataset.second === 'yes';
    if (profile.sync) ReactDOM.flushSync(() => updateOwner(next, second));
    else updateOwner(next, second);
  }

  /** Оставляет текстовый элемент на месте до явного размонтирования. */
  function Owner() {
    const [open, setOpen] = React.useState(profile.phase === undefined || profile.phase === 'retained');
    const [second, setSecond] = React.useState(false);
    const [mounted, setMounted] = React.useState(true);

    updateOwner = (next, newHost) => {
      if (profile.host === 'mount' || profile.host === 'replace') setSecond(newHost);
      if (profile.accept === 'close') setOpen(next);
      if (profile.accept === 'unmount') setMounted(false);
    };

    const tooltip = {
      open, trigger, title, rootClassName: panelClass, onOpenChange: request,
      forceRender: profile.phase === 'force',
      getPopupContainer: !profile.via ? lookup : undefined,
      getTooltipContainer: profile.via === 'tooltip' ? lookup : undefined
    };

    return h('section', null,
      h(antd.ConfigProvider, { theme, getPopupContainer: profile.via === 'provider' ? lookup : undefined },
        h('div', { style: { margin: '140px 225px' } },
          h('button', { id: ids.outside, type: 'button' }, 'Outside'),
          profile.phase === 'opened' && h('button', {
            id: ids.open, type: 'button', onClick: () => setOpen(true)
          }, 'Apply controlled open'),
          profile.phase === 'retained' && h('button', {
            id: ids.open, type: 'button', onClick: () => setOpen(false)
          }, 'Apply controlled close'),
          mounted && h(antd.Typography.Text, {
            id: ids.trigger, tabIndex: 0, ellipsis: { tooltip },
            style: { display: 'inline-block', width: 120, verticalAlign: 'middle' }
          }, text))),
      (!second || profile.host !== 'replace') && h('div', {
        id: ids.first, 'data-ellipsis-request-host': '',
        'data-ellipsis-request-target': second ? undefined : ''
      }),
      (second || profile.host === 'passive') && h('div', {
        id: ids.second, 'data-ellipsis-request-host': '',
        'data-ellipsis-request-target': second ? '' : undefined
      }));
  }

  ReactDOM.flushSync(() => ReactDOM.createRoot(document.querySelector('main')).render(h(Owner)));
  return antd.version;
}

/** Сверяет точное состояние вокруг запроса, включая черновик и фокус. */
async function recordRequest(page, profile, index) {
  const nodes = await captureEllipsisRequestNodes(page, profile, index);
  try {
    const before = await readEllipsisRequest(page, nodes);
    await armEllipsisRequest(page, profile, index);
    assert.deepEqual(await readEllipsisRequest(page, nodes), before);

    await performEllipsisRequest(page, profile.action, before.events.length);
    const after = await readEllipsisRequest(page, nodes);
    assert.deepEqual(after.events, [...before.events, requestsEllipsisOpen(profile.action)]);
    if (profile.phase === 'retained') {
      const resolvedHost = await page.locator('#' + ellipsisRequestIds.resolvedHost).textContent();
      assert.ok(resolvedHost && resolvedHost !== before.panel?.host);
      return { before, after, resolvedHost };
    }
    return { before, after };
  }
  finally {
    await releaseEllipsisRequestNodes(nodes);
  }
}

/** Изолирует измерения и диагностику браузера для каждого профиля. */
async function capture(browser, scripts, profile) {
  const { locale, timeZone } = antDesignReactReference;
  const page = await browser.newPage({
    viewport, locale, timezoneId: timeZone, reducedMotion: 'reduce'
  });
  page.setDefaultTimeout(6000);
  const errors = [];
  const diagnostics = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (['warning', 'error'].includes(message.type())) diagnostics.push(message.text());
  });

  try {
    await page.setContent(
      '<!doctype html><main></main>'
      + '<output id="' + ellipsisRequestIds.log + '">[]</output>'
      + '<output hidden id="' + ellipsisRequestIds.resolvedHost + '"></output>'
    );
    for (const content of scripts) await page.addScriptTag({ content });
    const version = await page.evaluate(mount, {
      ids: ellipsisRequestIds,
      draftName: ellipsisRequestDraftName,
      panelClass: ellipsisRequestPanelClass,
      profile,
      text: lifecycleText
    });
    assert.equal(version, antDesignReactReference.version);

    await openEllipsisRequest(page, profile);
    const requests = [await recordRequest(page, profile, 0)];
    if (!profile.accept && profile.phase !== 'retained') {
      requests.push(await recordRequest(page, profile, 1));
    }
    if (profile.phase === 'lazy') {
      assert.equal(await page.locator('#' + ellipsisRequestIds.resolvedHost).textContent(), '');
    }

    assert.deepEqual(errors, []);
    return { profile, requests, diagnostics };
  }
  catch (error) {
    throw new Error('Ellipsis tooltip capture failed for ' + profile.id, { cause: error });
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
  for (const profile of ellipsisRequestProfiles) {
    const result = await capture(browser, scripts, profile);
    assert.deepEqual(await capture(browser, scripts, profile), result, profile.id);
    cases.push(result);
  }

  const reference = { ...antDesignReactReference, viewport, browser: browser.version(), repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
