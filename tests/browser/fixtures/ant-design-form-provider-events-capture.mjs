// Captures callback ownership and the registry exposed by nested Form.Provider listeners.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';

const periods = ['first', 'second'];
const profiles = ['change', 'finish'].flatMap(event => ['replace', 'remove', 'add'].map(update => (
  { event, update, at: 'provider' }
)));
profiles.push({ event: 'change', update: 'replace', at: 'values' });

/** Mounts a public Form and attaches render-specific listeners to two provider scopes. */
function render(page, profile) {
  return page.evaluate(({ event, update, at }) => {
    const { React, ReactDOM, antd } = window;
    const { Form, Input } = antd;
    const element = React.createElement;
    const root = ReactDOM.createRoot(document.getElementById('probe'));
    const events = window.formProviderEvents = [];

    /** Renders new listeners and removes a registered peer during the initiating event. */
    function App() {
      const [revision, setRevision] = React.useState(0);
      const name = revision === 0 ? 'source' : 'updated';

      /** Commits the owning settings before the current callback returns. */
      function updateOwner() {
        ReactDOM.flushSync(() => setRevision(1));
      }

      /** Identifies each callback's render and the registry visible when it actually runs. */
      function provider(scope) {
        const absent = update === (revision === 0 ? 'add' : 'remove');
        if (scope === 'outer' && absent) return {};

        return {
          onFormChange(formName, { changedFields, forms }) {
            const names = Object.keys(forms).sort();
            events.push([scope + '-change', revision, formName, changedFields[0]?.value, names]);
            if (scope === 'inner' && event === 'change' && at === 'provider' && revision === 0) {
              updateOwner();
            }
          },
          onFormFinish(formName, { values, forms }) {
            events.push([scope + '-finish', revision, formName, values.value,
              Object.keys(forms).sort()]);
            if (scope === 'inner' && event === 'finish' && revision === 0) {
              updateOwner();
            }
          }
        };
      }

      const props = {
        name, initialValues: { value: 'initial' },
        onValuesChange(changed) {
          events.push(['values', revision, name, changed.value]);
          if (at === 'values' && revision === 0) updateOwner();
        },
        onFieldsChange(changed) {
          events.push(['fields', revision, name, changed[0]?.value]);
        },
        onFinish(values) {
          events.push(['finish', revision, name, values.value]);
        }
      };
      const input = element(Form.Item, { name: 'value' }, element(Input, { id: 'provider-value' }));
      const submit = element('button', { type: 'submit' }, 'Submit');
      const form = element(Form, props, input, submit);
      const inner = element(Form.Provider, provider('inner'), form);
      const peer = revision === 0 && element(Form, { name: 'peer' });

      return element(Form.Provider, provider('outer'), inner, peer);
    }

    ReactDOM.flushSync(() => root.render(element(App)));
  }, profile);
}

/** Records a native action before and after the owner changes the provider props. */
async function observe(page, profile) {
  await render(page, profile);
  for (const [index, value] of periods.entries()) {
    if (profile.event === 'change') {
      await page.locator('#provider-value').fill(value);
    }
    else {
      await page.getByRole('button', { name: 'Submit', exact: true }).click();
    }

    const finalCallback = profile.event === 'change' ? 'fields' : 'finish';
    await page.waitForFunction(({ label, count }) => (
      window.formProviderEvents.filter(([callback]) => callback === label).length === count
    ), { label: finalCallback, count: index + 1 });
    assert.equal(await page.locator('form#updated').count(), 1);
    assert.equal(await page.locator('form#peer').count(), 0);
  }

  return page.evaluate(() => window.formProviderEvents);
}

/** Runs each configuration with a fresh document and verified reference scripts. */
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
      cases.push({ profile, events: await observe(page, profile) });
      assert.deepEqual(errors, [], JSON.stringify(profile));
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
