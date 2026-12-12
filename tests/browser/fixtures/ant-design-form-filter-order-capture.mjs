// Measures writes made by getFieldsValue filters against the published Ant Design Form.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  filterOrderQueries, observeFilterOrder, snapshotFilterOrder
} from '../form/form-filter-order-driver.ts';

const { version, locale, timeZone } = antDesignReactReference;
const viewport = { width: 1000, height: 740 };

/** Mounts the browser fixture with the same filter callback used by the Svelte package. */
function mountReactForm(snapshot, query) {
  const { React, ReactDOM, antd } = window;
  const { createElement: h, useState } = React;
  const { ConfigProvider, Form, Input } = antd;
  const initialValues = {
    user: { name: 'Anna' }, 'user.name': 'Literal', rows: [{ name: 'First' }], unbound: 'Hidden'
  };

  /** Keeps the measurement outside render so the filter can write to the mounted form. */
  function Fixture() {
    const [form] = Form.useForm();
    const [result, setResult] = useState();
    const names = [['user', 'name'], 'user.name', ['rows', 0, 'name']];

    return h(ConfigProvider, { theme: { token: { motion: false } } },
      h(Form, { form, initialValues },
        names.map(name => h(Form.Item, { name, key: JSON.stringify(name) }, h(Input)))),
      h('button', { type: 'button', onClick: () => setResult(snapshot(form, query)) },
        `Project with ${query} filter`),
      h('output', { 'aria-label': 'Filter order snapshot' }, JSON.stringify(result)));
  }

  const root = ReactDOM.createRoot(document.getElementById('mount'));
  ReactDOM.flushSync(() => root.render(h(Fixture)));
}

/** Runs each overload against a fresh form and checks browser diagnostics. */
async function capture(browser, scripts) {
  const mount = mountReactForm.toString();
  const snapshot = snapshotFilterOrder.toString();
  const queries = {};
  for (const query of filterOrderQueries) {
    const page = await browser.newPage({ viewport, locale, timezoneId: timeZone });
    page.setDefaultTimeout(8_000);
    const messages = [];
    page.on('pageerror', error => messages.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) {
        messages.push(message.text());
      }
    });

    try {
      await page.setContent('<main id="mount"></main>');
      for (const content of scripts) {
        await page.addScriptTag({ content });
      }
      assert.equal(await page.evaluate(() => antd.version), version);
      const content = `(${mount})(${snapshot}, ${JSON.stringify(query)});`;
      await page.addScriptTag({ content });

      queries[query] = await observeFilterOrder(page, query);
      assert.deepEqual(messages, [], query);
    }
    finally {
      await page.close();
    }
  }

  return queries;
}

const output = process.argv[2];
assert.ok(output, 'Pass an output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });

try {
  const queries = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), queries);
  const reference = {
    ...antDesignReactReference, rcForm: '1.8.6', viewport, browser: browser.version(), repeat: 2
  };
  writeFileSync(output, JSON.stringify({ reference, queries }, null, 2) + '\n');
}
finally {
  await browser.close();
}
