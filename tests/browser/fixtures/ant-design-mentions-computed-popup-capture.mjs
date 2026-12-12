// Captures the computed Mentions.popupRender contract from the published React bundles.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { runInContext } from 'node:vm';
import { chromium } from '@playwright/test';
import {
  mentionPopupOptions, mentionPopupResults, mentionPopupViewport, observeComputedMentionsPopup
} from '../mentions/mentions-computed-popup-driver.ts';
import {
  antDesignReactReference, createAntDesignReactServerContext, loadAntDesignReactScripts
} from './ant-design-react-source.mjs';

/** Uses the real dropdown element, including the props passed by rc-mentions. */
async function mount(page) {
  const version = await page.evaluate(({ options, results }) => {
    const h = React.createElement;
    const log = document.querySelector('#mention-computed-events');
    const events = [];

    /** Records callback order without causing another render. */
    function record(...event) {
      events.push(event);
      log.textContent = JSON.stringify(events);
    }

    /** Replaces the result in place without changing the editor instance. */
    function Fixture() {
      const [mode, setMode] = React.useState('wrapped');

      /** Composes the original menu or returns a scalar or empty result. */
      function popupRender(menu) {
        const { prefixCls, options, opened } = menu.props;
        if (mode === 'wrapped') {
          const heading = h('strong', { key: 'heading' }, opened ? 'Members' : 'Opening');
          const original = React.cloneElement(menu, { key: 'original' });
          return [`${prefixCls} ${options.length}/`, [0, false, heading, null, original]];
        }
        if (mode === 'summary') {
          return [h('strong', { key: 'heading' }, 'Matches'), [' ', options.length, null, false]];
        }
        return {
          zero: 0,
          null: null,
          undefined: undefined,
          false: false,
          true: true,
          'empty-string': '',
          'empty-array': [],
          original: menu
        }[mode];
      }

      const control = h('select', {
        'aria-label': 'Mention result', value: mode, onChange: event => setMode(event.target.value)
      }, results.map(result => h('option', { key: result, value: result }, result)));
      const mentions = h(antd.Mentions, {
        'aria-label': 'Computed mention', options, popupRender,
        onChange: text => record('change', text),
        onSearch: (text, prefix) => record('search', text, prefix),
        onSelect: (option, prefix) => record('select', option.value, prefix)
      });
      return h(antd.ConfigProvider, { theme: { token: { motion: false } } }, control, mentions);
    }

    const root = ReactDOM.createRoot(document.querySelector('#mount'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, { options: mentionPopupOptions, results: mentionPopupResults });
  assert.equal(version, antDesignReactReference.version);
}

/** Checks whether a closed instance evaluates the user renderer on the server. */
function captureServer() {
  const context = createAntDesignReactServerContext();
  const json = runInContext(`
    const h = React.createElement;
    let calls = 0;
    const body = ReactDOMServer.renderToStaticMarkup(h(antd.Mentions, {
      defaultValue: '@beta',
      popupRender: () => { calls++; return 'Computed popup'; }
    }));
    JSON.stringify({ calls, textarea: body.includes('<textarea'),
      value: body.includes('@beta'), popup: body.includes('Computed popup') });
  `, context);
  return JSON.parse(json);
}

/** Captures a new document and collects every browser error and warning. */
async function capture(browser, scripts) {
  const { locale, timeZone } = antDesignReactReference;
  const page = await browser.newPage({ viewport: mentionPopupViewport, locale, timezoneId: timeZone });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (['warning', 'error'].includes(message.type())) errors.push(message.text());
  });
  try {
    await page.setContent('<div id="mount"></div><output id="mention-computed-events">[]</output>');
    for (const content of scripts) await page.addScriptTag({ content });
    await mount(page);
    const view = await observeComputedMentionsPopup(page);
    assert.deepEqual(errors, []);
    return view;
  }
  finally {
    await page.close();
  }
}

const output = process.argv[2];
assert.ok(output, 'Pass an output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const server = captureServer();
  assert.deepEqual(captureServer(), server);
  const view = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), view);
  const { version, revision, archives, locale, timeZone } = antDesignReactReference;
  const bundle = archives.find(archive => archive.name === `antd-${version}.tgz`);
  assert.ok(bundle);
  const reference = {
    version, revision, archiveSha256: bundle.sha256, source: bundle.member,
    repeat: 2, viewport: mentionPopupViewport, locale, timeZone
  };
  writeFileSync(output, `${JSON.stringify({ reference, server, view }, null, 2)}\n`);
}
finally {
  await browser.close();
}
