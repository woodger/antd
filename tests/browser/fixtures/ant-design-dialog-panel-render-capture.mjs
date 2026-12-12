// Записывает исходные рендеры панелей из Ant Design React 6.6.8.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { runInContext } from 'node:vm';
import { chromium } from '@playwright/test';
import {
  dialogPanelProfiles, dialogPanelStyles, dialogPanelTheme, dialogPanelViewport, observeDialogPanel
} from '../dialog/dialog-panel-render-driver.ts';
import {
  antDesignReactReference, createAntDesignReactServerContext, loadAntDesignReactScripts
} from './ant-design-react-source.mjs';

/** Измеряет открытые и принудительно смонтированные панели до запуска браузера. */
function captureServer() {
  const context = createAntDesignReactServerContext();
  const diagnostics = [];
  context.console = {
    ...console,
    warn: message => diagnostics.push(String(message)),
    error: message => diagnostics.push(String(message))
  };
  const raw = runInContext(`JSON.stringify(['modal', 'drawer'].flatMap(kind => {
    const h = React.createElement;
    const Component = kind === 'modal' ? antd.Modal : antd.Drawer;
    const prop = kind === 'modal' ? 'modalRender' : 'drawerRender';
    return ['cold', 'open', 'forced'].map(mode => {
      let calls = 0;
      const body = ReactDOMServer.renderToString(h(Component, {
        open: mode === 'open',
        forceRender: mode === 'forced',
        getContainer: false,
        title: 'Panel renderer',
        [prop](node) {
          calls++;
          return [React.cloneElement(node, {key: 'copy', 'data-ssr-rendered-panel': ''}), 0];
        }
      }));
      return { kind, mode, calls, panel: body.includes('data-ssr-rendered-panel') };
    });
  }))`, context);
  return { profiles: JSON.parse(raw), diagnostics };
}

/** Монтирует панель с теми же входами, что использует сценарий Svelte. */
async function mount(page, scripts, profile) {
  await page.setContent('<main id="root"></main>');
  for (const content of scripts) {
    await page.addScriptTag({ content });
  }

  const version = await page.evaluate(({ profile, styles, theme }) => {
    const { React, ReactDOM, antd } = window;
    const h = React.createElement;

    /** Меняет входные данные владельца между фазами, сохраняя тип панели. */
    function Owner() {
      const [open, setOpen] = React.useState(false);
      const [revision, setRevision] = React.useState(0);
      const [replaced, setReplaced] = React.useState(false);
      const calls = React.useRef(new Set());
      const events = React.useRef([]);
      const output = React.useRef(null);
      const modal = profile.kind === 'modal';
      const Component = modal ? antd.Modal : antd.Drawer;

      function revise() {
        setRevision(value => value + 1);
      }

      function requestClose() {
        events.current.push('close');
        revise();
        setOpen(false);
      }

      function panelRender(original) {
        const { className, style, children } = original.props;
        calls.current.add(JSON.stringify([
          revision, className, style?.['--panel-style-origin'] ?? null, children != null
        ]));
        if (replaced) {
          return [h('button', { key: 'replacement', type: 'button', 'data-panel-replacement': '' },
            'Replacement'), [false, null, 0]];
        }

        const copy = React.cloneElement(original, {
          key: 'copy', id: 'copied-panel',
          className: modal ? [className, 'authored-panel'].filter(Boolean).join(' ') : 'authored-panel',
          style: { outlineOffset: 6 + revision }, 'data-panel-copy': ''
        });
        return [copy, [`Panel ${revision}`, false, 0]];
      }

      function publish() {
        output.current.textContent = JSON.stringify({
          calls: Array.from(calls.current, item => JSON.parse(item)),
          events: events.current.splice(0)
        });
        calls.current.clear();
      }

      const settings = {
        title: 'Panel renderer', open, styles, getContainer: false,
        ...(profile.force ? { forceRender: true } : {}),
        ...(profile.destroy ? { destroyOnHidden: true } : {}),
        afterOpenChange: next => events.current.push(next ? 'opened' : 'closed')
      };
      const panel = h(Component, modal ? {
        ...settings,
        modalRender: panelRender,
        onCancel: requestClose,
        afterClose: () => events.current.push('afterClose')
      } : { ...settings, drawerRender: panelRender, onClose: requestClose },
      h('input', { 'data-panel-editor': '', 'aria-label': 'Panel draft', defaultValue: '' }));

      return h(antd.ConfigProvider, { theme },
        h('section', { id: 'panel-render-fixture', 'data-panel-open': open },
          h('button', { id: 'open-rendered-panel', type: 'button', onClick() {
            revise();
            setOpen(true);
          } }, 'Open panel'),
          h('button', { id: 'revise-rendered-panel', type: 'button', onClick: revise }, 'Revise panel'),
          h('button', { id: 'replace-rendered-panel', type: 'button', onClick() {
            revise();
            setReplaced(true);
          } }, 'Replace panel'),
          h('button', { id: 'read-panel-trace', type: 'button', onClick: publish }, 'Read trace'),
          h('output', { ref: output, 'data-panel-trace': '', hidden: true }),
          panel));
    }

    const root = ReactDOM.createRoot(document.getElementById('root'));
    ReactDOM.flushSync(() => root.render(h(Owner)));
    return antd.version;
  }, { profile, styles: dialogPanelStyles, theme: dialogPanelTheme });
  assert.equal(version, antDesignReactReference.version);
}

/** Проверяет один профиль в новом документе и сохраняет реальные ошибки браузера. */
async function captureBrowser(browser, scripts, profile) {
  const { locale, timeZone } = antDesignReactReference;
  const page = await browser.newPage({ viewport: dialogPanelViewport, locale, timezoneId: timeZone });
  page.setDefaultTimeout(8000);
  const diagnostics = [];
  page.on('pageerror', error => diagnostics.push(error.message));
  page.on('console', message => {
    if (['warning', 'error'].includes(message.type())) diagnostics.push(message.text());
  });

  try {
    await mount(page, scripts, profile);
    const result = await observeDialogPanel(page, profile);
    assert.deepEqual(diagnostics, [], profile.id);
    return result;
  }
  finally {
    await page.close();
  }
}

const output = process.argv[2];
assert.ok(output, 'Pass the output path');
const ssr = captureServer();
assert.deepEqual(captureServer(), ssr);
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const profiles = {};
  for (const profile of dialogPanelProfiles) {
    const result = await captureBrowser(browser, scripts, profile);
    assert.deepEqual(await captureBrowser(browser, scripts, profile), result, profile.id);
    profiles[profile.id] = result;
  }
  const reference = { ...antDesignReactReference, viewport: dialogPanelViewport,
    browser: browser.version(), repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, ssr, profiles }, null, 2) + '\n');
}
finally {
  await browser.close();
}
