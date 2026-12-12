// Captures QRCode.statusRender using the verified Ant Design React bundles.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { runInContext } from 'node:vm';
import { chromium } from '@playwright/test';
import {
  antDesignReactReference, createAntDesignReactServerContext, loadAntDesignReactScripts
} from './ant-design-react-source.mjs';
import {
  observeComputedQRStatus, qrDrawingTypes, qrStatuses, qrStatusLocale, qrStatusViewport
} from '../qr-code/qrcode-computed-status-driver.ts';

/** Checks renderer arguments, selected content, and skipped active and absent codes in SSR. */
function captureServer() {
  const context = createAntDesignReactServerContext();
  const json = runInContext(`
    const h = React.createElement;
    const locale = { QRCode: {
      expired: 'QR-код устарел', refresh: 'Обновить', scanned: 'Отсканировано'
    } };
    function observe(value, status) {
      const calls = [];
      const onRefresh = () => {};
      const statusRender = info => {
        calls.push({ status: info.status, locale: info.locale, sameRefresh: info.onRefresh === onRefresh });
        if (info.status === 'loading') return 0;
        if (info.status === 'expired') {
          const label = h('strong', { key: 'status' }, 'Refresh marker');
          return [label, [0, null, false]];
        }
        return undefined;
      };
      const qr = h(antd.QRCode, {
        type: 'svg', value, status, statusRender, onRefresh
      });
      const body = ReactDOMServer.renderToStaticMarkup(h(antd.ConfigProvider, { locale }, qr));
      const cover = body.match(/<div class="ant-qrcode-cover[^"]*">(.*?)<\\/div>/)?.[1] ?? null;
      return { value, status, calls, cover, drawing: body.includes('<svg') };
    }
    const samples = ${JSON.stringify(qrStatuses)}.map(status => observe('source-code', status));
    JSON.stringify([...samples, observe('', 'expired')]);
  `, context);
  return JSON.parse(json);
}

/** Binds the actual React renderer to status, locale, and a replaceable callback. */
async function mount(page, scripts, type) {
  await page.setContent('<div id="mount"></div>');
  for (const content of scripts) await page.addScriptTag({ content });

  const version = await page.evaluate(({ type, choices, copy }) => {
    const h = React.createElement;

    /** Preserves the drawing while owner-controlled inputs change. */
    function Fixture() {
      const [status, setStatus] = React.useState('expired');
      const [revised, setRevised] = React.useState(false);
      const [events, setEvents] = React.useState([]);
      const locale = revised ? copy.updated : copy.initial;

      /** Observably distinguishes the two refresh callbacks. */
      function refresh(label) {
        setEvents(events => [...events, label]);
        setStatus('active');
      }

      const onRefresh = revised ? () => refresh('renewed') : () => refresh('initial');

      /** Returns source nodes, numeric zero, or no cover content. */
      function statusRender(info) {
        if (info.status === 'loading') return 0;
        if (info.status === 'scanned') return null;
        assertCurrentRefresh(info.onRefresh, onRefresh);

        const action = h('button', {
          key: 'action', type: 'button', onClick: info.onRefresh
        }, info.locale.refresh);
        return [info.locale.expired, ' / ', [0, false, null, action]];
      }

      const control = h('select', {
        'aria-label': 'Computed QR status', value: status,
        onChange: event => setStatus(event.currentTarget.value)
      }, choices.map(choice => h('option', { key: choice, value: choice }, choice)));
      const update = h('button', { type: 'button', onClick: () => setRevised(true) },
        'Update QR copy and action');
      const qr = h(antd.QRCode, {
        id: 'computed-qr', value: 'source-code', type, status, statusRender, onRefresh,
        onClick: () => setEvents(events => [...events, 'root'])
      });

      return h(antd.ConfigProvider, { locale: { QRCode: locale }, theme: { token: { motion: false } } },
        control, update, qr, h('output', { id: 'computed-qr-events' }, JSON.stringify(events)));
    }

    /** Verifies the public callback is supplied directly. */
    function assertCurrentRefresh(received, expected) {
      if (received !== expected) throw new Error('Unexpected QRCode refresh callback');
    }

    const root = ReactDOM.createRoot(document.querySelector('#mount'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, { type, choices: qrStatuses, copy: qrStatusLocale });
  assert.equal(version, antDesignReactReference.version);
}

/** Measures both drawing types and collects browser warnings and errors. */
async function capture(browser, scripts) {
  const { locale, timeZone } = antDesignReactReference;
  const views = {};
  for (const type of qrDrawingTypes) {
    const page = await browser.newPage({ viewport: qrStatusViewport, locale, timezoneId: timeZone });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['error', 'warning'].includes(message.type())) errors.push(message.text());
    });
    try {
      await mount(page, scripts, type);
      views[type] = await observeComputedQRStatus(page, type);
      assert.deepEqual(errors, []);
    }
    finally {
      await page.close();
    }
  }
  return views;
}

const output = process.argv[2];
assert.ok(output, 'Pass an output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const server = captureServer();
  assert.deepEqual(captureServer(), server);
  const browserViews = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), browserViews);
  const { version, revision, archives, locale, timeZone } = antDesignReactReference;
  const bundle = archives.find(archive => archive.name === `antd-${version}.tgz`);
  assert.ok(bundle);
  const reference = {
    version, revision, archiveSha256: bundle.sha256, source: bundle.member,
    repeat: 2, viewport: qrStatusViewport, locale, timeZone
  };
  writeFileSync(output, `${JSON.stringify({ reference, server, browser: browserViews }, null, 2)}\n`);
}
finally {
  await browser.close();
}
