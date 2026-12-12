// Captures AutoComplete's nullable value contract from the verified React bundles.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { runInContext } from 'node:vm';
import { chromium } from '@playwright/test';
import {
  antDesignReactReference, createAntDesignReactServerContext, loadAntDesignReactScripts
} from './ant-design-react-source.mjs';
import {
  nullableCompletionEditors, nullableCompletionOptions, nullableCompletionValues,
  nullableCompletionViewport, observeNullableCompletion, readNullableCompletionMarkup
} from '../auto-complete/auto-complete-null-value-driver.ts';

/** Captures the native control before any client effects run. */
function captureServer() {
  const context = createAntDesignReactServerContext();
  const json = runInContext(`
    const h = React.createElement;
    const editors = ${JSON.stringify(nullableCompletionEditors)};
    const cases = ${JSON.stringify(nullableCompletionValues)};
    JSON.stringify(editors.flatMap(editor => cases.map(({ id, props }) => ({
      id,
      markup: ReactDOMServer.renderToStaticMarkup(h(antd.AutoComplete, {
        ...props, id: 'nullable-completion'
      }, editor === 'textarea' ? h('textarea', { rows: 3 }) : null))
    }))));
  `, context);
  return JSON.parse(json).map(({ id, markup }) => ({ id, ...readNullableCompletionMarkup(markup) }));
}

/** Mounts a controlled-null AutoComplete with a conflicting initial default. */
async function mount(page, scripts, editor) {
  await page.setContent('<main id="mount"></main><output id="nullable-completion-events">[]</output>');
  for (const content of scripts) await page.addScriptTag({ content });

  const version = await page.evaluate(({ editor, options }) => {
    const h = React.createElement;
    const events = [];
    const log = document.getElementById('nullable-completion-events');

    /** Records public callbacks without triggering owner renders. */
    function record(...event) {
      events.push(event);
      log.textContent = JSON.stringify(events);
    }

    /** Drives the same editor through controlled text, null, and release. */
    function Fixture() {
      const [value, setValue] = React.useState(null);

      /** Changes ownership while leaving the focused editor in place. */
      function command(id, value) {
        return h('button', { id: `nullable-completion-${id}`, type: 'button',
          onClick: () => setValue(value) }, id);
      }

      const field = h(antd.AutoComplete, {
        id: 'nullable-completion', 'aria-label': 'Nullable completion',
        value, defaultValue: 'stored default', options, style: { width: 240 },
        showSearch: { onSearch: text => record('search', text) },
        onChange: (next, option) => record('change', next, option?.value),
        onSelect: (next, option) => record('select', next, option?.value),
        onOpenChange: open => record('open', open)
      }, editor === 'textarea' ? h('textarea', { rows: 3 }) : null);

      return h(antd.ConfigProvider, { theme: { token: { motion: false } } },
        field, command('seed', 'seed'), command('null', null), command('release', undefined));
    }

    const root = ReactDOM.createRoot(document.getElementById('mount'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, { editor, options: nullableCompletionOptions });
  assert.equal(version, antDesignReactReference.version);
}

/** Replays both editor types and checks their reported console messages. */
async function capture(browser, scripts) {
  const { locale, timeZone } = antDesignReactReference;
  const views = [];
  for (const editor of nullableCompletionEditors) {
    const page = await browser.newPage({ viewport: nullableCompletionViewport, locale, timezoneId: timeZone });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) errors.push(message.text());
    });
    try {
      await mount(page, scripts, editor);
      views.push(await observeNullableCompletion(page));
      assert.deepEqual(errors, []);
    }
    finally {
      await page.close();
    }
  }
  assert.deepEqual(views[1], views[0]);
  return views[0];
}

const output = process.argv[2];
assert.ok(output, 'Pass an output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const server = captureServer();
  assert.deepEqual(captureServer(), server);
  const browserFrames = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), browserFrames);
  const { version, revision, archives, locale, timeZone } = antDesignReactReference;
  const bundle = archives.find(archive => archive.name === `antd-${version}.tgz`);
  assert.ok(bundle);
  const reference = { version, revision, archiveSha256: bundle.sha256, source: bundle.member,
    repeat: 2, viewport: nullableCompletionViewport, locale, timeZone };
  writeFileSync(output, `${JSON.stringify({ reference, server, browser: browserFrames }, null, 2)}\n`);
}
finally {
  await browser.close();
}
