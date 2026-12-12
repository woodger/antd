// Снимает реакции опубликованных диалогов на запрос видимости и смену контейнера.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  armDialogRequest, dialogRequestCount, dialogRequestDraftLabel, dialogRequestHostClass,
  dialogRequestIds, dialogRequestPhoto, dialogRequestProfiles, dialogRequestTitle, isImageRequest,
  openRequestPanel, performDialogRequest, readDialogRequest
} from '../dialog/dialog-request-host-driver.ts';

const viewport = { width: 1150, height: 750 };

/** Монтирует владельца, который меняет хост без замены настроек контейнера. */
function mount({ profile, image, ids, panelClass, title, draftLabel, photo }) {
  const { React, ReactDOM, antd } = window;
  const { createElement: h, useMemo, useState } = React;
  const events = [];
  const lifecycle = [];
  const lookups = [];
  const theme = { token: { motion: false } };
  const items = [photo];
  const classNames = { popup: { root: panelClass } };
  const eventOutput = document.getElementById(ids.requests);
  const lifecycleOutput = document.getElementById(ids.lifecycle);
  const lookupOutput = document.getElementById(ids.lookups);

  /** Фиксирует назначение и фактические аргументы getter без кратных рендеров того же хоста. */
  function lookup(...args) {
    const host = document.querySelector('[data-dialog-request-target]') ?? document.body;
    if (!lookupOutput.textContent) lookups.length = 0;
    const call = [host.id || 'body', args.length, args[0] === document.body];
    if (JSON.stringify(lookups.at(-1)) !== JSON.stringify(call)) lookups.push(call);
    lookupOutput.textContent = JSON.stringify(lookups);
    return host;
  }

  /** Записывает завершение видимости текущего узла портала. */
  function afterOpenChange(next) {
    lifecycle.push(next);
    lifecycleOutput.textContent = JSON.stringify(lifecycle);
  }

  const getContainer = profile.setting === 'local' ? lookup
    : profile.setting === 'selector' ? '[data-dialog-request-target]' : undefined;

  /** Обрабатывает callback, меняя разметку владельца без замены open в профилях отклонения. */
  function Owner() {
    const [open, setOpen] = useState(profile.initiallyOpen === true);
    const [second, setSecond] = useState(false);
    const [mounted, setMounted] = useState(true);

    /** Меняет размещение, принимает запрос или синхронно удаляет окно. */
    function request(event) {
      events.push(event);
      eventOutput.textContent = JSON.stringify(events);
      if (profile.closeListener && event !== 'closable') return;

      if (profile.update === 'mount' || profile.update === 'accept') setSecond(value => !value);
      if (profile.update === 'replace') ReactDOM.flushSync(() => setSecond(value => !value));
      if (profile.update === 'accept') setOpen(false);
      if (profile.update === 'unmount') ReactDOM.flushSync(() => setMounted(false));
    }

    const preview = useMemo(() => ({
      open, getContainer, afterOpenChange,
      onOpenChange(next, ...details) { request([next, ...details]); }
    }), [open]);

    /** Настраивает одинаковые действия с сохранением payload исходного компонента. */
    function renderPanel() {
      if (image) {
        return profile.family === 'Image'
          ? h(antd.Image, { src: photo, alt: 'Preview sample', preview, classNames })
          : h(antd.Image.PreviewGroup, { items, preview, classNames });
      }

      const modal = profile.family === 'Modal';
      const callbacks = modal ? {
        onCancel: () => request('cancel'), onOk: () => request('ok'),
        closable: profile.closeListener ? { onClose: () => request('closable') } : true
      } : { onClose: () => request('close') };
      const props = { open, title, getContainer, rootClassName: panelClass, afterOpenChange };
      return h(antd[profile.family], { ...props, ...callbacks },
        h('input', { 'aria-label': draftLabel, defaultValue: 'Initial draft' }));
    }

    return h(antd.ConfigProvider, { theme, getPopupContainer: profile.setting === 'provider' ? lookup : undefined },
      h('button', { id: ids.open, onClick: () => setOpen(true) }, 'Open panel'),
      (profile.update !== 'replace' || !second) && h('div', {
        id: ids.first, 'data-dialog-request-host': '', 'data-dialog-request-target': second ? undefined : ''
      }),
      mounted && renderPanel(),
      (second || profile.update === 'passive') && h('div', {
        id: ids.second, 'data-dialog-request-host': '', 'data-dialog-request-target': second ? '' : undefined
      }));
  }

  ReactDOM.flushSync(() => ReactDOM.createRoot(document.querySelector('main')).render(h(Owner)));
  return antd.version;
}

/** Записывает состояние до и после каждого запроса на новой странице. */
async function capture(browser, scripts, profile) {
  const { locale, timeZone } = antDesignReactReference;
  const page = await browser.newPage({ viewport, locale, timezoneId: timeZone, reducedMotion: 'reduce' });
  page.setDefaultTimeout(6000);
  const diagnostics = [];
  page.on('pageerror', error => diagnostics.push(error.message));
  page.on('console', message => {
    if (['warning', 'error'].includes(message.type())) diagnostics.push(message.text());
  });

  try {
    const ids = dialogRequestIds;
    await page.setContent('<!doctype html><main></main>'
      + `<output id="${ids.requests}">[]</output><output id="${ids.lifecycle}">[]</output>`
      + `<output hidden id="${ids.lookups}"></output>`);
    for (const content of scripts) await page.addScriptTag({ content });
    const version = await page.evaluate(mount, {
      profile, image: isImageRequest(profile), ids, panelClass: dialogRequestHostClass,
      title: dialogRequestTitle, draftLabel: dialogRequestDraftLabel, photo: dialogRequestPhoto
    });
    assert.equal(version, antDesignReactReference.version);
    await openRequestPanel(page, profile);

    const samples = [];

    // Keep the original panel handle alive through both observations.
    async function recordRequest(index) {
      const original = await armDialogRequest(page, profile, index);
      try {
        const before = await readDialogRequest(page, original);
        await performDialogRequest(page, profile.action);
        const after = await readDialogRequest(page, original);
        samples.push({ before, after });
      }
      finally {
        await original.dispose();
      }
    }

    for (let index = 0; index < dialogRequestCount(profile); index++) {
      await recordRequest(index);
    }
    assert.deepEqual(diagnostics, []);
    return { profile, samples };
  }
  catch (error) {
    throw new Error('Dialog request capture failed for ' + profile.id, { cause: error });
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
  for (const profile of dialogRequestProfiles) {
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
