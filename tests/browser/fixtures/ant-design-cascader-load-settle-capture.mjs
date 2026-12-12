// Captures Cascader loading settlement through the verified Ant Design React runtime.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import { cascaderLoadCases, observeCascaderLoad } from '../cascader/cascader-load-settle-driver.ts';

const { version, locale, timeZone } = antDesignReactReference;
const viewport = { width: 1000, height: 720 };

/** Mounts one source instance with an owner that updates the option after loading. */
async function mount(page, scripts, sample) {
  await page.setContent('<main id="app"></main>');
  for (const content of scripts) {
    await page.addScriptTag({ content });
  }
  const actualVersion = await page.evaluate(sample => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useRef, useState } = React;
    const initial = [
      { value: 'lazy', label: 'Lazy branch', isLeaf: false },
      { value: 'empty', label: 'Empty branch', isLeaf: false }
    ];

    // Keeps the Promise and option updates independent.
    function Owner() {
      const [options, setOptions] = useState(initial);
      const [events, setEvents] = useState([]);
      const pending = useRef();

      // Records the source callback order without changing the chosen path.
      function record(event) {
        setEvents(values => [...values, event]);
      }

      // Ends the async callback while leaving the lazy option untouched.
      function loadData(path) {
        pending.current = path.at(-1).value;
        record(`load:${path.map(option => option.value).join('/')}`);
        return Promise.resolve().then(() => record('load-promise-resolved'));
      }

      // Publishes the completed branch through options, including an absent leaf flag.
      function settle() {
        const target = pending.current;
        if (target === undefined) {
          throw new Error('Missing pending Cascader branch');
        }

        setOptions(current => current.map(option => {
          if (option.value !== target) {
            return option;
          }
          if (sample.id === 'inferred-leaf') {
            const { isLeaf: _isLeaf, ...leaf } = option;
            return leaf;
          }
          if (sample.id === 'explicit-leaf') {
            return { ...option, isLeaf: true };
          }
          const children = sample.id === 'empty' ? [] : [{ value: 'child', label: 'Loaded child' }];
          return { ...option, children };
        }));
        pending.current = undefined;
      }

      return h(React.Fragment, null, h(antd.ConfigProvider, { theme: { token: { motion: false } } },
        h(antd.Cascader, {
          className: 'load-probe',
          style: { width: 360 },
          options,
          loadData,
          onOpenChange: open => record(`open:${open}`),
          onChange: value => record(`change:${JSON.stringify(value)}`),
          popupRender: menu => h(React.Fragment, null, menu,
            h('button', { type: 'button', onMouseDown: event => event.preventDefault(),
              onClick: settle }, sample.action))
        })), h('output', { 'aria-label': 'Path events' }, events.join('|')));
    }

    const root = ReactDOM.createRoot(document.getElementById('app'));
    ReactDOM.flushSync(() => root.render(h(Owner)));
    return antd.version;
  }, sample);
  assert.equal(actualVersion, version);
  await page.locator('.load-probe').click();
}

/** Captures an isolated option update and checks source diagnostics. */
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
    const trace = await observeCascaderLoad(page, sample);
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
    for (const sample of cascaderLoadCases) {
      samples.push(await capture(browser, scripts, sample));
    }
    runs.push(samples);
  }
  assert.deepEqual(runs[0], runs[1]);
  const reference = { ...antDesignReactReference, rcCascader: '1.22.0', viewport,
    browser: browser.version(), repeat: runs.length };
  writeFileSync(output, JSON.stringify({ reference, samples: runs[0] }, null, 2) + '\n');
}
finally {
  await browser.close();
}
