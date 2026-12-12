// Captures the editor and form value when an owner stops supplying a text value.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import { actOnInputRelease, readInputRelease } from '../input/input-value-release-driver.ts';

const { version, locale, timeZone } = antDesignReactReference;
const viewport = { width: 900, height: 640 };
const scenarios = [
  {
    id: 'input-starts-controlled', field: 'input', value: 'Owned text', defaultValue: 'Initial text',
    actions: ['focus', 'release', 'reset', 'fill:Local text', 'resize', 'blur', 'focus']
  },
  {
    id: 'textarea-takes-control', field: 'textarea', defaultValue: 'Initial\nlines',
    actions: ['focus', 'control', 'release', 'fill:Local\nlines', 'resize', 'blur', 'focus']
  },
  {
    id: 'password-starts-controlled', field: 'password', value: 'Owner secret',
    defaultValue: 'Initial secret',
    actions: ['focus', 'release', 'reset', 'fill:Local secret', 'resize', 'blur', 'focus']
  },
  {
    id: 'search-starts-empty', field: 'search', value: '', defaultValue: 'Initial query',
    actions: ['focus', 'release', 'fill:Local query', 'press:Enter', 'resize', 'reset', 'focus']
  }
];

/** Mounts the public React field with a retained form and its imperative ref. */
async function mount(page, scripts, scenario) {
  await page.setContent('<main id="root"></main>');
  for (const content of scripts) {
    await page.addScriptTag({ content });
  }

  const actual = await page.evaluate(scenario => {
    const { React, ReactDOM, antd } = window;
    const h = React.createElement;
    const fields = {
      input: antd.Input,
      textarea: antd.Input.TextArea,
      password: antd.Input.Password,
      search: antd.Input.Search
    };
    const Field = fields[scenario.field];

    /** Owns a value prop independently of selection, focus, and the current editor. */
    function Owner() {
      const [value, setValue] = React.useState(scenario.value);
      const [width, setWidth] = React.useState(180);
      const [events, setEvents] = React.useState([]);
      const editor = React.useRef(null);

      /** Tracks the order of user notifications. */
      function record(event) {
        setEvents(previous => [...previous, event]);
      }

      /** Replaces owner props or uses the public ref without focusing the command button. */
      function command(event) {
        switch (event.currentTarget.value) {
          case 'control':
            setValue('New\nowner');
            break;
          case 'release':
            setValue(undefined);
            break;
          case 'resize':
            setWidth(220);
            break;
          case 'focus':
            editor.current.focus({ cursor: 'all' });
            break;
          case 'blur':
            editor.current.blur();
            break;
          default: throw new Error('Unknown Input action ' + event.currentTarget.value);
        }
      }

      return h('form', { onSubmit: event => event.preventDefault() },
        h(Field, {
          ref: editor,
          name: 'editor',
          'aria-label': 'Release editor',
          defaultValue: scenario.defaultValue,
          ...(value === undefined ? {} : { value }),
          style: { width },
          ...(scenario.field === 'textarea' ? { autoSize: true } : {}),
          onChange: event => record(['change', event.target.value]),
          onPressEnter: () => record(['enter']),
          ...(scenario.field === 'search' ? {
            onSearch: query => record(['search', query])
          } : {})
        }),
        h('button', { id: 'input-release-command', type: 'button', onClick: command }, 'Command'),
        h('output', { id: 'input-release-events', hidden: true }, JSON.stringify(events)));
    }

    const root = ReactDOM.createRoot(document.getElementById('root'));
    ReactDOM.flushSync(() => root.render(h(Owner)));
    return antd.version;
  }, scenario);
  assert.equal(actual, version);
}

/** Collects independent browser frames after owner effects and native resets have settled. */
async function capture(browser, scripts) {
  const profiles = [];
  for (const scenario of scenarios) {
    const page = await browser.newPage({ locale, timezoneId: timeZone, viewport });
    page.setDefaultTimeout(8_000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) errors.push(message.text());
    });

    try {
      await mount(page, scripts, scenario);
      const frames = [];
      for (const action of ['mount', ...scenario.actions]) {
        await actOnInputRelease(page, action);
        await page.evaluate(() => new Promise(resolve => {
          requestAnimationFrame(() => requestAnimationFrame(resolve));
        }));
        frames.push({ action, ...await readInputRelease(page) });
      }

      assert.deepEqual(errors, [], scenario.id);
      profiles.push({ scenario, frames });
    }
    finally {
      await page.close();
    }
  }
  return profiles;
}

const output = process.argv[2];
assert.ok(output, 'Pass the reference output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });

try {
  const profiles = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), profiles);
  const reference = {
    ...antDesignReactReference, rcInput: '1.3.1', viewport, browser: browser.version(), repeat: 2
  };
  writeFileSync(output, JSON.stringify({ reference, profiles }, null, 2) + '\n');
}
finally {
  await browser.close();
}
