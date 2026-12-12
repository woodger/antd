// Records the textarea draft before and after the confirmation key is released in React.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';

const draft = '  Changed  ';
const viewport = { width: 960, height: 640 };
const profiles = [
  { id: 'caret', start: draft.length, end: draft.length, direction: 'none' },
  { id: 'selection', start: 3, end: 6, direction: 'backward' }
];

/** Mounts an ordinary editable paragraph with no prefix or theme overrides. */
async function mount(page, scripts) {
  await page.setContent('<main id="mount"></main><output id="events">[]</output>');
  for (const content of scripts) await page.addScriptTag({ content });

  const actual = await page.evaluate(() => {
    const { antd, React, ReactDOM } = window;
    const { createElement: h, useState } = React;
    const events = [];

    /** Publishes the component's callback order to the test document. */
    function record(...event) {
      events.push(event);
      document.getElementById('events').textContent = JSON.stringify(events);
    }

    /** Applies the text passed to the public save callback. */
    function Fixture() {
      const [value, setValue] = useState('Original');
      return h(antd.Typography.Paragraph, { id: 'editable', editable: {
        tooltip: 'Edit',
        onStart: () => record('start'),
        onChange(next) {
          record('change', next);
          setValue(next);
        },
        onEnd: () => record('end')
      } }, value);
    }

    const root = ReactDOM.createRoot(document.getElementById('mount'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  });
  assert.equal(actual, antDesignReactReference.version);
}

/** Separates the user's key press from the key release that confirms the edit. */
async function observe(page, selection) {
  const edit = page.getByRole('button', { name: 'Edit', exact: true });
  const editor = page.locator('.ant-typography-edit-content textarea');
  const output = page.locator('#events');
  await edit.click();
  await editor.fill(draft);
  await editor.evaluate((input, range) => input.setSelectionRange(range.start, range.end, range.direction),
    selection);

  await page.keyboard.down('Enter');
  const pressed = { draft: await editor.inputValue(), events: JSON.parse(await output.textContent()) };
  await page.keyboard.up('Enter');
  await edit.waitFor();

  return {
    pressed,
    saved: await page.locator('#editable').innerText(),
    events: JSON.parse(await output.textContent()),
    focusRestored: await edit.evaluate(button => button === document.activeElement)
  };
}

/** Starts a fresh editor for each selection and checks the browser diagnostics. */
async function capture(browser, scripts) {
  const { locale, timeZone: timezoneId } = antDesignReactReference;
  const cases = {};
  for (const profile of profiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) errors.push(message.text());
    });
    try {
      await mount(page, scripts);
      cases[profile.id] = await observe(page, profile);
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
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
  args: process.platform === 'linux' ? ['--enable-gpu', '--use-angle=vulkan'] : ['--enable-gpu']
});
try {
  const cases = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), cases);
  const reference = { ...antDesignReactReference, viewport, draft, profiles, repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
