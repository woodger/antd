// Captures live precision and formatter changes in the published React InputNumber.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  inputNumberFormatProfiles, observeInputNumberFormat
} from '../input-number/input-number-format-settings-driver.ts';

const viewport = { width: 900, height: 600 };
const { locale, timeZone, version } = antDesignReactReference;

/** Renders the same option updates against the source component's public props. */
function mount(profile) {
  const { createElement: h, useState } = React;

  /** Leaves the visible spelling alone during typing and marks empty formatted output. */
  function formatter(number, { userTyping, input }) {
    if (userTyping) return input;
    return number === '' ? 'Empty' : '$' + number;
  }

  /** Keeps value ownership and callback logging independent of the formatting switches. */
  function Fixture() {
    const [value, setValue] = useState(profile.initial);
    const [precision, setPrecision] = useState(undefined);
    const [useFormatter, setFormatter] = useState(false);
    const [events, setEvents] = useState([]);

    /** Appends the original event arguments in delivery order. */
    function record(...event) {
      setEvents(previous => [...previous, event]);
    }

    /** Updates the numeric value and precision in the same owner event. */
    function assign(next) {
      setValue(next);
      setPrecision(2);
    }

    /** Supplies a button driven by the same browser action as the package fixture. */
    function button(action, title, onClick) {
      return h('button', { id: 'format-' + action, type: 'button', onClick }, title);
    }

    return h('form', { onSubmit: event => event.preventDefault() },
      h(antd.InputNumber, {
        'aria-label': 'Draft number', name: 'number', value, defaultValue: profile.defaultValue,
        stringMode: profile.stringMode, precision, formatter: useFormatter ? formatter : undefined,
        changeOnBlur: !profile.keepOnBlur,
        onChange: next => {
          record('change', next);
          if (profile.accept) setValue(next);
        },
        onInput: text => record('input', text), onPressEnter: () => record('enter')
      }),
      h('div', { hidden: true },
        button('precision', 'Set precision', () => setPrecision(2)),
        button('formatter', 'Format', () => setFormatter(true)),
        button('remove-formatter', 'Remove formatter', () => setFormatter(false)),
        button('assign', 'Assign value and precision', () => assign(7.25)),
        button('clear', 'Clear value and set precision', () => assign(null))),
      button('blur', 'Leave editor'),
      h('output', { id: 'format-events', hidden: true }, JSON.stringify(events)));
  }

  const root = ReactDOM.createRoot(document.getElementById('root'));
  ReactDOM.flushSync(() => root.render(h(Fixture)));
  return antd.version;
}

/** Runs every profile on a fresh page with the verified UMD scripts. */
async function capture(browser, scripts) {
  const cases = {};
  for (const profile of inputNumberFormatProfiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId: timeZone });
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) errors.push(message.text());
    });

    try {
      await page.setContent('<!doctype html><body style="margin:0"><div id="root"></div></body>');
      for (const content of scripts) await page.addScriptTag({ content });
      assert.equal(await page.evaluate(mount, profile), version);
      cases[profile.id] = await observeInputNumberFormat(page, profile);
      assert.deepEqual(errors, [], profile.id);
    }
    finally {
      await page.close();
    }
  }
  return cases;
}

const [output] = process.argv.slice(2);
assert.ok(output, 'Pass an InputNumber formatting capture output path');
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
