// Captures the validation metadata of registered fields after setFieldsValue.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  formMergeCases, mergeFields, mergeInitialValues, observeFormMerge
} from '../form/form-merge-metadata-driver.ts';

const { version, locale, timeZone } = antDesignReactReference;
const viewport = { width: 1000, height: 740 };

/** Mounts one source form with both aggregate paths and registered descendants. */
async function mount(page, scripts, sample) {
  await page.setContent('<main id="app"></main>');
  for (const content of scripts) {
    await page.addScriptTag({ content });
  }
  const actualVersion = await page.evaluate(({ fields, initialValues, sample }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useState } = React;
    const { Form, ConfigProvider } = antd;

    // Registers a real field without assigning object values to an HTML input.
    function ValueProbe({ label }) {
      return h('span', null, label);
    }

    // Captures the store immediately after each public model write.
    function Probe() {
      const [form] = Form.useForm();
      const [snapshot, setSnapshot] = useState({});
      const [events, setEvents] = useState([]);

      // Reads only observable values and messages, with a separate event ledger.
      function readSnapshot() {
        setSnapshot({
          values: form.getFieldsValue(true),
          messages: fields.map(({ label, name }) => ({
            label, errors: form.getFieldError(name), warnings: form.getFieldWarning(name)
          }))
        });
      }

      // Gives each registered path distinct manual errors and warnings.
      function seedMessages() {
        form.setFields(fields.map(({ label, name }) => ({
          name, errors: [`${label} error`], warnings: [`${label} warning`]
        })));
        readSnapshot();
      }

      // Applies one external partial merge before measuring the registered paths.
      function updateValues() {
        form.setFieldsValue(sample.patch);
        readSnapshot();
      }

      return h(ConfigProvider, { theme: { token: { motion: false } } },
        h(Form, {
          form, initialValues,
          onValuesChange: () => setEvents(previous => [...previous, 'values']),
          onFieldsChange: () => setEvents(previous => [...previous, 'fields'])
        }, fields.map(({ name, label }) => h(Form.Item, { name, key: label },
          h(ValueProbe, { label })))),
        h('button', { type: 'button', onClick: seedMessages }, 'Seed merge messages'),
        h('button', { type: 'button', onClick: updateValues }, sample.action),
        h('output', { 'aria-label': 'Merge snapshot' }, JSON.stringify({ ...snapshot, events })));
    }

    const root = ReactDOM.createRoot(document.getElementById('app'));
    ReactDOM.flushSync(() => root.render(h(Probe)));
    return antd.version;
  }, { fields: mergeFields, initialValues: mergeInitialValues, sample });
  assert.equal(actualVersion, version);
}

/** Records one write and verifies that the React runtime stays free of warnings. */
async function capture(browser, scripts, sample) {
  const page = await browser.newPage({ viewport, locale, timezoneId: timeZone });
  page.setDefaultTimeout(8_000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (['warning', 'error'].includes(message.type())) {
      errors.push(message.text());
    }
  });

  try {
    await mount(page, scripts, sample);
    const trace = await observeFormMerge(page, sample);
    assert.deepEqual(errors, [], sample.id);
    return { id: sample.id, ...trace };
  }
  finally {
    await page.close();
  }
}

const output = process.argv[2];
assert.ok(output, 'Pass the output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });

try {
  const runs = [];
  for (let run = 0; run < 2; run++) {
    const samples = [];
    for (const sample of formMergeCases) {
      samples.push(await capture(browser, scripts, sample));
    }
    runs.push(samples);
  }
  assert.deepEqual(runs[0], runs[1]);
  const reference = { ...antDesignReactReference, rcForm: '1.8.6', viewport,
    browser: browser.version(), repeat: runs.length };
  writeFileSync(output, JSON.stringify({ reference, samples: runs[0] }, null, 2) + '\n');
}
finally {
  await browser.close();
}
