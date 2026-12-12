// Captures Mentions Enter when an authored keyboard listener replaces the options or editor.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';

/** Mounts the stock Mentions with revision-specific options and event listeners. */
function mountMentions(update) {
  const h = React.createElement;

  /** Applies an owner update before returning from the active keyboard listener. */
  function Owner() {
    const [revision, setRevision] = React.useState(0);
    const [mounted, setMounted] = React.useState(true);
    const [events, setEvents] = React.useState([]);
    const options = revision ? [{ value: 'andrew', label: 'Andrew' }]
      : [{ value: 'alice', label: 'Alice' }];

    /** Keeps the listener's version in the observation even if React commits another render. */
    function record(...entry) {
      setEvents(previous => [...previous, entry]);
    }

    /** Requests removal while handling Enter in a closed editor. */
    function press() {
      record('press', revision);
      if (update === 'closed') {
        ReactDOM.flushSync(() => {
          setRevision(revision + 1);
          setMounted(false);
        });
      }
    }

    /** Changes the owner's options after the user has pressed Enter on the highlighted item. */
    function down(event) {
      if (event.key !== 'Enter') return;
      record('down', revision);
      if (update === 'closed') return;
      if (update === 'cancel') event.preventDefault();
      ReactDOM.flushSync(() => {
        setRevision(revision + 1);
        if (update === 'remove') setMounted(false);
      });
    }

    const field = h(antd.Mentions, {
      id: 'owner-mentions', options, onKeyDown: down, onPressEnter: press,
      onChange: value => record('change', revision, value),
      onSelect: (option, prefix) => record('select', revision, option.value, prefix)
    });
    return h('section', { 'data-revision': revision },
      h(antd.ConfigProvider, { theme: { token: { motion: false } } }, mounted && field),
      h('output', { id: 'events' }, JSON.stringify(events)),
      h('button', { onClick: () => setEvents([]) }, 'Clear events'));
  }

  ReactDOM.createRoot(document.querySelector('main')).render(h(Owner));
  return antd.version;
}

/** Records the visible text and untouched sequence of public callbacks in a fresh page. */
async function capture(browser, scripts, update) {
  const { locale, timeZone, version } = antDesignReactReference;
  const page = await browser.newPage({ locale, timezoneId: timeZone });
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'warning' || message.type() === 'error') errors.push(message.text());
  });

  try {
    await page.setContent('<!doctype html><main></main>');
    for (const content of scripts) await page.addScriptTag({ content });
    assert.equal(await page.evaluate(mountMentions, update), version);

    const editor = page.locator('#owner-mentions');
    await editor.focus();
    if (update !== 'closed') {
      await editor.press('@');
      await page.getByText('Alice', { exact: true }).waitFor();
      await page.getByRole('button', { name: 'Clear events' }).dispatchEvent('click');
    }
    await page.keyboard.press('Enter');

    await page.locator('main section[data-revision="1"]').waitFor();
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const text = await editor.count() ? await editor.inputValue() : null;
    const output = await page.locator('#events').textContent();
    assert.deepEqual(errors, [], update);
    return { update, text, events: JSON.parse(output) };
  }
  finally {
    await page.close();
  }
}

const output = process.argv[2] ?? new URL('../../reference/ant-design-mentions-key-owner-reference.json', import.meta.url);
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });

try {
  const cases = [];
  for (const update of ['replace', 'remove', 'closed', 'cancel']) {
    const sample = await capture(browser, scripts, update);
    assert.deepEqual(await capture(browser, scripts, update), sample);
    cases.push(sample);
  }

  const reference = { ...antDesignReactReference, browser: browser.version(), repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
