// Measures the source refresh icon with two drawing types and a custom status renderer.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  observeQRCodeIcons, qrcodeIconProfiles, qrcodeIconSize, qrcodeIconTheme, qrcodeIconTypes,
  qrcodeIconValue
} from '../qr-code/qrcode-icon-prefix-driver.ts';

const viewport = { width: 900, height: 600 };

/** Mounts an actual Ant Design QRCode with a controlled status. */
async function mount(page, scripts, profile, type) {
  await page.setContent('<div id="mount"></div>');
  for (const content of scripts) {
    await page.addScriptTag({ content });
  }

  const version = await page.evaluate(({ profile, type, value, size, theme }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useState } = React;
    const { ConfigProvider, QRCode } = antd;
    const prefixCls = profile.id === 'local' ? profile.component : undefined;

    /** Drives the real cover while leaving the QR value and drawing type fixed. */
    function Fixture() {
      const [namespace, setNamespace] = useState('glyph');
      const [status, setStatus] = useState('expired');
      const [mode, setMode] = useState('main');
      const [events, setEvents] = useState([]);

      /** Reopens the cover with its custom renderer or a nested namespace reset. */
      function show(next) {
        setMode(next);
        setStatus('expired');
      }

      /** Records the owner's refresh and exposes the active drawing. */
      function refresh() {
        setEvents(events => [...events, 'refresh']);
        setStatus('active');
      }

      /** Renders an authored icon and uses the refresh passed by QRCode. */
      function authored(info) {
        return h('button', { type: 'button', onClick: info.onRefresh },
          h('span', { className: 'authored-refresh', 'data-qrcode-authored': true,
            'aria-hidden': true }, '↻'), info.status + ' ' + info.locale.refresh);
      }

      return h('main', { 'data-qrcode-icon-namespace': namespace },
        h('input', { 'aria-label': 'QR icon prefix', defaultValue: 'glyph',
          onInput: event => setNamespace(event.currentTarget.value) }),
        h('output', { id: 'qr-icon-events' }, JSON.stringify(events)),
        h('button', { type: 'button', onClick: () => show('authored') }, 'Show custom status'),
        h('button', { type: 'button', onClick: () => show('reset') }, 'Show default icon prefix'),
        h(ConfigProvider, { prefixCls: profile.root, direction: profile.direction,
          iconPrefixCls: namespace, theme },
        h(ConfigProvider, { iconPrefixCls: mode === 'reset' ? 'anticon' : '' },
        h(QRCode, { prefixCls, type, value, size, status, onRefresh: refresh,
          statusRender: mode === 'authored' ? authored : undefined,
          onClick: () => setEvents(events => [...events, 'root']) }))));
    }

    const root = ReactDOM.createRoot(document.getElementById('mount'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, { profile, type, value: qrcodeIconValue, size: qrcodeIconSize, theme: qrcodeIconTheme });
  assert.equal(version, antDesignReactReference.version);
}

/** Repeats the measured interaction in fresh documents for all six configurations. */
async function capture(browser, scripts) {
  const { locale, timeZone: timezoneId } = antDesignReactReference;
  const cases = {};
  for (const type of qrcodeIconTypes) {
    for (const profile of qrcodeIconProfiles) {
      const page = await browser.newPage({ viewport, locale, timezoneId });
      const id = `${type}:${profile.id}`;
      page.setDefaultTimeout(8000);
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      page.on('console', message => {
        if (['error', 'warning'].includes(message.type())) errors.push(message.text());
      });

      try {
        await mount(page, scripts, profile, type);
        cases[id] = await observeQRCodeIcons(page, profile, type);
        assert.deepEqual(errors, [], id);
      }
      catch (error) {
        throw new Error(id, { cause: error });
      }
      finally {
        await page.close();
      }
    }
  }
  return cases;
}

const output = process.argv[2];
assert.ok(output, 'Pass the reference output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
  args: process.platform === 'linux' ? ['--enable-gpu', '--use-angle=vulkan'] : ['--enable-gpu']
});
try {
  const cases = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), cases);
  const result = cases['canvas:canonical'];
  for (const sample of Object.values(cases)) assert.deepEqual(sample, result);
  const reference = { ...antDesignReactReference, viewport, repeat: 2,
    profiles: qrcodeIconProfiles, types: qrcodeIconTypes };
  writeFileSync(output, JSON.stringify({ reference, result }, null, 2) + '\n');
}
finally {
  await browser.close();
}
