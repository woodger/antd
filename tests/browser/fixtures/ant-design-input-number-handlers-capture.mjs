// Records direct handler precedence in the unmodified Ant Design 6.6.8 browser bundle.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import { handlerModes, observeInputNumberHandlers } from '../input-number/input-number-handlers-driver.ts';

const { version, locale, timeZone } = antDesignReactReference;
const viewport = { width: 800, height: 540 };

/** Mounts the public InputNumber with independent nested and direct handler values. */
function mountFixture({ mode, uncontrolled }) {
  const { createElement: h, useState } = React;
  const { ConfigProvider, InputNumber } = antd;

  /** Supplies both regular and empty React nodes through the public wrapper. */
  function Fixture() {
    const [stage, setStage] = useState(0);
    const [value, setValue] = useState(2);
    const [events, setEvents] = useState([]);
    const upper = h('b', { key: 'marker', 'data-step-content': 'direct-up' }, 'Direct');
    const nested = {
      upIcon: h('b', { 'data-step-content': 'nested-up' }, 'Increase'),
      downIcon: h('b', { 'data-step-content': 'nested-down' }, 'Decrease')
    };
    const overrides = [
      {}, { upHandler: ['Raise ', [upper, ' ', 0]] }, { upHandler: undefined, downHandler: null },
      { upHandler: 0, downHandler: false }, { upHandler: [], downHandler: '' }, {},
      { controls: true }, { controls: false, upHandler: upper },
      { readOnly: true, upHandler: upper }, { disabled: true, upHandler: upper }
    ];

    /** Records numerical updates and step metadata in delivery order. */
    function record(...event) {
      setEvents(previous => [...previous, event]);
    }

    return h(ConfigProvider, { theme: { token: { motion: false } } },
      h('form', { 'data-stage': stage },
        h(InputNumber, {
          mode, name: 'quantity', 'aria-label': 'Quantity', className: 'handler-probe',
          ...(uncontrolled ? { defaultValue: 2 } : { value }),
          controls: nested, ...overrides[stage],
          onChange(next) {
            record('change', next);
            if (!uncontrolled) {
              setValue(next);
            }
          },
          onStep: (value, { offset, type, emitter }) => record('step', value, offset, type, emitter)
        }),
        h('button', { type: 'button', id: 'handler-next', onClick: () => setStage(previous => previous + 1) }, 'Next'),
        h('output', { hidden: true }, JSON.stringify(events))));
  }

  ReactDOM.createRoot(document.getElementById('root')).render(h(Fixture));
}

/** Captures the step controls in a fresh standards-mode document. */
async function capture(browser, mode, scripts, uncontrolled = false) {
  const page = await browser.newPage({ viewport, locale, timezoneId: timeZone });
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));

  try {
    await page.setContent('<!doctype html><main id="root"></main>');
    for (const content of scripts) {
      await page.addScriptTag({ content });
    }
    assert.deepEqual(await page.evaluate(() => [antd.version, document.compatMode]), [version, 'CSS1Compat']);
    await page.evaluate(mountFixture, { mode, uncontrolled });
    const frames = await observeInputNumberHandlers(page);
    assert.deepEqual(errors, []);
    return frames;
  }
  finally {
    await page.close();
  }
}

const output = process.argv[2] ?? new URL('./ant-design-input-number-handlers-reference.json', import.meta.url);
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
const cases = {};
try {
  for (const mode of handlerModes) {
    const frames = await capture(browser, mode, scripts);
    assert.deepEqual(await capture(browser, mode, scripts), frames);
    for (let repeat = 0; repeat < 2; repeat += 1) {
      assert.deepEqual(await capture(browser, mode, scripts, true), frames);
    }
    cases[mode] = frames;
  }
}
finally {
  await browser.close();
}

const reference = { ...antDesignReactReference, viewport, repeat: 2, uncontrolledRepeat: 2 };
const metadata = JSON.stringify(reference, null, 2).replaceAll('\n', '\n  ');
const results = Object.entries(cases).map(([mode, frames]) =>
  `    "${mode}": [\n${frames.map(frame => `      ${JSON.stringify(frame)}`).join(',\n')}\n    ]`);
writeFileSync(output, `{\n  "reference": ${metadata},\n  "cases": {\n${results.join(',\n')}\n  }\n}\n`);
