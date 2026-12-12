// Снимает исходный футер и действия подтверждений из Ant Design React 6.6.8.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { runInContext } from 'node:vm';
import { chromium } from '@playwright/test';
import {
  modalFooterProfiles, modalFooterTheme, modalFooterViewport,
  observeConfirmationFooter, observeOrdinaryFooter
} from '../modal/modal-footer-render-driver.ts';
import {
  antDesignReactReference, createAntDesignReactServerContext, loadAntDesignReactScripts
} from './ant-design-react-source.mjs';

/** Измеряет вызовы вычисляемого футера до монтирования React-портала. */
function captureServer() {
  const context = createAntDesignReactServerContext();
  const diagnostics = [];
  context.console = {
    ...console,
    warn: message => diagnostics.push(String(message)),
    error: message => diagnostics.push(String(message))
  };
  const output = runInContext(`JSON.stringify(['cold', 'open', 'forced', 'loading'].map(mode => {
    let calls = 0;
    const body = ReactDOMServer.renderToString(React.createElement(antd.Modal, {
      getContainer: false,
      open: mode === 'open' || mode === 'loading',
      forceRender: mode === 'forced',
      loading: mode === 'loading',
      footer() { calls++; return 'Server footer'; }
    }));
    return { mode, calls, footer: body.includes('Server footer') };
  }))`, context);
  return { cases: JSON.parse(output), diagnostics };
}

/** Подключает к настоящему React Modal те же публичные входы, что и в сценариях Svelte. */
async function mount(page, scripts, profile) {
  await page.setContent('<main id="root"></main>');
  for (const script of scripts) {
    await page.addScriptTag({ content: script });
  }

  const version = await page.evaluate(({ profile, theme }) => {
    const { React, ReactDOM, antd } = window;
    const h = React.createElement;

    /** Собирает наблюдения о вызовах, исключая повтор одного ввода при внутренних ререндерах. */
    function useTrace() {
      const calls = React.useRef(new Set());
      const events = React.useRef([]);
      const output = React.useRef(null);

      function record(input, original, buttons) {
        calls.current.add(JSON.stringify([
          input, original.type === React.Fragment, Object.keys(buttons)
        ]));
      }

      function read() {
        output.current.textContent = JSON.stringify({
          calls: Array.from(calls.current, item => JSON.parse(item)),
          events: events.current.splice(0)
        });
        calls.current.clear();
      }

      return { record, events: events.current, output, read };
    }

    /** Переключает только входы владельца обычного Modal. */
    function Ordinary() {
      const [open, setOpen] = React.useState(false);
      const [loading, setLoading] = React.useState(false);
      const [mode, setMode] = React.useState('group');
      const [revision, setRevision] = React.useState(0);
      const [transition, setTransition] = React.useState();
      const trace = useTrace();
      const revise = () => setRevision(value => value + 1);

      function footer(original, buttons) {
        trace.record(revision, original, buttons);
        if (mode === 'empty') return null;
        if (mode === 'zero') return 0;
        if (mode === 'buttons') {
          return [h(buttons.OkBtn, { key: 'approve' }), h(buttons.CancelBtn, { key: 'decline' })];
        }

        return [React.cloneElement(original, { key: 'original' }),
          [`Footer ${revision}`, false, 0, h(antd.Button, { key: 'extra' }, 'Extra')]];
      }

      const dialog = h(antd.Modal, {
        open, loading, title: 'Computed footer', getContainer: false,
        ...(profile === 'forced' ? { forceRender: true } : {}),
        okText: 'Approve', cancelText: 'Decline', footer,
        transitionName: '', maskTransitionName: '',
        onOk() {
          trace.events.push('approve');
          revise();
          setOpen(false);
        },
        afterClose: () => trace.events.push('afterClose'),
        afterOpenChange(visible) {
          const phase = visible ? 'opened' : 'closed';
          trace.events.push(phase);
          setTransition(phase);
        }
      }, h('input', { id: 'footer-draft', 'aria-label': 'Footer draft', defaultValue: '' }));

      return h(antd.ConfigProvider, { theme, componentDisabled: true },
        h('section', { id: 'footer-fixture', 'data-footer-open': open, 'data-footer-transition': transition },
          h('button', { id: 'open-footer-modal', type: 'button', onClick() {
            revise();
            setOpen(true);
          } }, 'Open modal'),
          ...['buttons', 'empty', 'zero', 'group'].map(kind =>
            h('button', { key: kind, id: `footer-${kind}`, type: 'button', onClick() {
              revise();
              setMode(kind);
            } }, kind)),
          h('button', { id: 'footer-hidden-edit', type: 'button', onClick: revise }, 'Hidden edit'),
          h('button', { id: 'footer-loading', type: 'button', onClick() {
            revise();
            setLoading(value => !value);
          } }, 'Toggle loading'),
          h('button', { id: 'read-footer-render', type: 'button', onClick: trace.read }, 'Read trace'),
          h('output', { ref: trace.output, 'data-footer-trace': '', hidden: true }),
          dialog));
    }

    /** Запускает реальные контекстные и статические подтверждения с управляемым Promise. */
    function Confirmation() {
      const [modal, holder] = antd.Modal.useModal();
      const trace = useTrace();
      const handle = React.useRef(null);
      const resolve = React.useRef(null);

      function options(enabled) {
        return {
          title: 'Computed confirmation', okText: 'Approve', cancelText: 'Decline',
          okButtonProps: { id: 'approve-footer-test' },
          okCancel: profile === 'contextual', transitionName: '', maskTransitionName: '',
          footer(original, buttons) {
            trace.record(enabled ? 'buttons' : 'empty', original, buttons);
            if (!enabled) return null;
            return [h(buttons.OkBtn, { key: 'approve' }), h(buttons.CancelBtn, { key: 'decline' }),
              ['Footer ', false, 0]];
          },
          onOk() {
            trace.events.push('approve');
            return new Promise(done => { resolve.current = done; });
          },
          afterClose: () => trace.events.push('afterClose')
        };
      }

      const controls = h(React.Fragment, null,
        h('button', { id: 'open-footer-confirmation', type: 'button', onClick() {
          handle.current = profile === 'contextual'
            ? modal.confirm(options(false))
            : antd.Modal.confirm(options(false));
        } }, 'Open confirmation'),
        h('button', { id: 'enable-footer-buttons', type: 'button',
          onClick: () => handle.current.update(options(true)) }, 'Enable actions'),
        h('button', { id: 'resolve-footer-confirmation', type: 'button',
          onClick: () => resolve.current() }, 'Resolve confirmation'),
        h('button', { id: 'read-footer-render', type: 'button', onClick: trace.read }, 'Read trace'),
        h('output', { ref: trace.output, hidden: true, 'data-footer-trace': '' }),
        holder);
      return profile === 'contextual' ? h(antd.ConfigProvider, { theme }, controls) : controls;
    }

    const root = ReactDOM.createRoot(document.getElementById('root'));
    const Fixture = profile === 'lazy' || profile === 'forced' ? Ordinary : Confirmation;
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, { profile, theme: modalFooterTheme });
  assert.equal(version, antDesignReactReference.version);
}

/** Повторяет сценарий в новом документе и проверяет ошибки браузера. */
async function captureBrowser(browser, scripts, profile) {
  const { locale, timeZone } = antDesignReactReference;
  const page = await browser.newPage({ viewport: modalFooterViewport, locale, timezoneId: timeZone });
  page.setDefaultTimeout(8000);
  const diagnostics = [];
  page.on('pageerror', error => diagnostics.push(error.message));
  page.on('console', message => {
    if (['warning', 'error'].includes(message.type())) diagnostics.push(message.text());
  });

  try {
    await mount(page, scripts, profile);
    const result = profile === 'lazy' || profile === 'forced'
      ? await observeOrdinaryFooter(page)
      : await observeConfirmationFooter(page);
    assert.deepEqual(diagnostics, [], profile);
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
  for (const profile of modalFooterProfiles) {
    const result = await captureBrowser(browser, scripts, profile);
    assert.deepEqual(await captureBrowser(browser, scripts, profile), result, profile);
    profiles[profile] = result;
  }
  const reference = { ...antDesignReactReference, viewport: modalFooterViewport,
    browser: browser.version(), repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, ssr, profiles }, null, 2) + '\n');
}
finally {
  await browser.close();
}
