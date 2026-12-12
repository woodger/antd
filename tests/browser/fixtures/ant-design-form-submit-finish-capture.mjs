// Compares submission listeners at validation settlement and at provider delivery.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';

const profiles = [
  { id: 'native', submit: 'Submit', update: 'replace', provider: false },
  { id: 'model', submit: 'Submit model', update: 'replace', provider: true, inside: 'replace' },
  { id: 'ref', submit: 'Submit ref', update: 'add', provider: true },
  { id: 'remove', submit: 'Submit', update: 'remove', provider: true },
  { id: 'reject', submit: 'Submit', update: 'replace', provider: true, reject: true },
  { id: 'unmount', submit: 'Submit', update: 'replace', provider: true, inside: 'unmount' }
];

/** Mounts a form whose validator can stay pending across two owner renders. */
function render(page, profile) {
  return page.evaluate(profile => {
    const { React, ReactDOM, antd } = window;
    const { Form, Input } = antd;
    const element = React.createElement;
    const root = ReactDOM.createRoot(document.getElementById('probe'));
    const trace = window.formSubmitEvents = [];

    /** Keeps validation suspended until a button commits a changed listener. */
    function validator(_, value) {
      trace.push(['validate', value]);
      return new Promise((resolve, reject) => {
        window.formSubmitRelease = () => profile.reject ? reject(new Error('Rejected')) : resolve();
      });
    }

    /** Uses render-specific callbacks and an optional synchronous change during delivery. */
    function App() {
      const [form] = Form.useForm();
      const ref = React.useRef(null);
      const [revision, setRevision] = React.useState(0);
      const [visible, setVisible] = React.useState(true);

      /** Each provider records the settings from the render that installed its listener. */
      function provider(scope) {
        return {
          onFormFinish(_, { values }) {
            trace.push([scope, revision, values.value]);
            if (scope !== 'inner' || revision !== 1) return;

            if (profile.inside === 'replace') ReactDOM.flushSync(() => setRevision(2));
            if (profile.inside === 'unmount') ReactDOM.flushSync(() => setVisible(false));
          }
        };
      }

      const omit = profile.update === (revision === 0 ? 'add' : 'remove');
      const props = {
        form, ref, name: 'source', initialValues: { value: 'Ada' },
        onFinish: omit ? undefined : values => trace.push(['finish', revision, values.value]),
        onFinishFailed({ values, errorFields }) {
          trace.push(['failed', revision, values.value, errorFields[0]?.errors[0]]);
        }
      };
      const item = element(Form.Item, { name: 'value', rules: [{ validator }] }, element(Input));
      const submit = element('button', { type: 'submit' }, 'Submit');
      const editor = visible && element(Form, props, item, submit);
      const content = profile.provider
        ? element(Form.Provider, provider('outer'), element(Form.Provider, provider('inner'), editor))
        : editor;

      return element(React.Fragment, null, content,
        element('button', { onClick: () => form.submit() }, 'Submit model'),
        element('button', { onClick: () => ref.current?.submit() }, 'Submit ref'),
        element('button', { onClick: () => setRevision(1) }, 'Change listeners'),
        element('button', { onClick: () => window.formSubmitRelease() }, 'Release validation'),
        element('output', { id: 'revision' }, revision));
    }

    ReactDOM.flushSync(() => root.render(element(App)));
  }, profile);
}

/** Changes callbacks only once the active validation is demonstrably pending. */
async function observe(page, profile) {
  await render(page, profile);
  await page.getByRole('button', { name: profile.submit, exact: true }).click();
  await page.waitForFunction(() => typeof window.formSubmitRelease === 'function');
  await page.getByRole('button', { name: 'Change listeners', exact: true }).click();
  await page.waitForFunction(() => document.getElementById('revision').textContent === '1');
  const pending = await page.evaluate(() => window.formSubmitEvents);
  await page.getByRole('button', { name: 'Release validation', exact: true }).click();

  const terminal = profile.reject ? 'failed' : profile.provider ? 'outer' : 'finish';
  await page.waitForFunction(label => window.formSubmitEvents.some(([kind]) => kind === label),
    terminal);
  const settled = await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => resolve({
    events: window.formSubmitEvents,
    revision: Number(document.getElementById('revision').textContent),
    mounted: Boolean(document.getElementById('source'))
  }))));

  return { pending, ...settled };
}

/** Runs each profile against the verified published scripts in a fresh document. */
async function capture(browser, scripts) {
  const { version, locale, timeZone: timezoneId } = antDesignReactReference;
  const cases = [];
  for (const profile of profiles) {
    const page = await browser.newPage({ locale, timezoneId });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (message.type() === 'warning' || message.type() === 'error') errors.push(message.text());
    });
    try {
      await page.setContent('<div id="probe"></div>');
      for (const content of scripts) await page.addScriptTag({ content });
      assert.equal(await page.evaluate(() => window.antd.version), version);
      cases.push({ profile, ...await observe(page, profile) });
      assert.deepEqual(errors, [], profile.id);
    }
    finally {
      await page.close();
    }
  }
  return cases;
}

const output = process.argv[2];
assert.ok(output, 'Pass the reference output path');
const { version, revision, archives, locale, timeZone } = antDesignReactReference;
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
  args: process.platform === 'linux' ? ['--enable-gpu', '--use-angle=vulkan'] : ['--enable-gpu']
});
try {
  const cases = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), cases);
  const reference = {
    version, revision, archiveSha256: archives[2].sha256, locale, timeZone, repeat: 2
  };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
