// Captures validation and submission across setFieldsValue on the pinned React release.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  formMergeValidationCases, initialMergeValidationValues, observeFormMergeValidation
} from '../form/form-validation-merge-driver.ts';

const { version, locale, timeZone } = antDesignReactReference;
const viewport = { width: 900, height: 650 };

/** Renders the real public model and exposes its asynchronous result. */
function mount({ profile, initialValues }) {
  const { createElement: h, useState, useRef } = React;
  const { ConfigProvider, Form, Input } = antd;

  /** Registers the details path without coercing the object to input text. */
  function Details() {
    return h('span', null, 'Details');
  }

  /** Uses the same validation and submit actions as the native fixture. */
  function Fixture() {
    const [form] = Form.useForm();
    const [snapshot, setSnapshot] = useState({ calls: 0, outcome: null });
    const calls = useRef(0);
    const release = useRef(undefined);

    /** Captures the state after the public write or completion callback. */
    function read(outcome = null) {
      setSnapshot({
        calls: calls.current,
        validating: form.isFieldValidating('name'),
        errors: form.getFieldError('name'),
        values: form.getFieldsValue(true),
        outcome
      });
    }

    /** Waits for the test driver to finish the outstanding rule. */
    function validator() {
      calls.current++;
      read();
      return new Promise((resolve, reject) => {
        release.current = () => {
          if (profile.invalid) {
            reject(new Error('Name rejected'));
          }
          else {
            resolve();
          }
        };
      });
    }

    /** Records the error fields and the freshness flag from the public failure. */
    function recordError({ values, outOfDate, errorFields }) {
      read({ kind: 'invalid', values, outOfDate, errors: errorFields.flatMap(field => field.errors) });
    }

    /** Runs a direct validation check or starts a submission through the mounted Form. */
    function start() {
      if (profile.mode === 'submit') {
        form.submit();
        return;
      }

      form.validateFields({ validateOnly: profile.mode === 'validate-only' }).then(
        values => read({ kind: 'validated', values }), recordError
      );
    }

    /** Applies the patch and measures it before releasing validation. */
    function merge() {
      form.setFieldsValue(profile.patch);
      read();
    }

    return h(ConfigProvider, { theme: { token: { motion: false } } },
      h(Form, {
        form, initialValues,
        onFinish: values => read({ kind: 'submitted', values }),
        onFinishFailed: recordError
      },
      h(Form.Item, { name: 'name', label: 'Name', rules: [{ validator }] }, h(Input)),
      h(Form.Item, { name: 'details' }, h(Details))),
      h('button', { type: 'button', onClick: start }, 'Start check'),
      h('button', { type: 'button', onClick: merge }, 'Merge values'),
      h('button', { type: 'button', onClick: () => release.current?.() }, 'Release check'),
      h('output', { 'data-testid': 'merge-validation-state' }, JSON.stringify(snapshot)));
  }

  const root = ReactDOM.createRoot(document.getElementById('root'));
  ReactDOM.flushSync(() => root.render(h(Fixture)));
  return antd.version;
}

/** Replays each case on a fresh document with the verified browser bundle. */
async function capture(browser, scripts) {
  const cases = {};
  for (const profile of formMergeValidationCases) {
    const page = await browser.newPage({ viewport, locale, timezoneId: timeZone });
    page.setDefaultTimeout(8_000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) errors.push(message.text());
    });

    try {
      await page.setContent('<!doctype html><div id="root"></div>');
      for (const content of scripts) await page.addScriptTag({ content });
      const actualVersion = await page.evaluate(mount, {
        profile, initialValues: initialMergeValidationValues
      });
      assert.equal(actualVersion, version);
      cases[profile.id] = await observeFormMergeValidation(page);
      assert.deepEqual(errors, [], profile.id);
    }
    finally {
      await page.close();
    }
  }
  return cases;
}

const [output] = process.argv.slice(2);
assert.ok(output, 'Pass the Form validation merge capture output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const cases = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), cases);
  const reference = { ...antDesignReactReference, viewport, browser: browser.version(), repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
