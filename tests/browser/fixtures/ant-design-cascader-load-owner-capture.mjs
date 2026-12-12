// Captures a Cascader click whose lazy callback synchronously changes its owner.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import { cascaderLoadOwnerCases, observeCascaderLoadOwner } from '../cascader/cascader-load-owner-driver.ts';

const { version, locale, timeZone } = antDesignReactReference;
const viewport = { width: 980, height: 640 };

/** Mounts a React owner that commits new selection settings during loadData. */
async function mount(page, scripts, sample) {
  await page.setContent('<main id="app"></main><output id="cascader-load-owner-events" hidden></output>');
  for (const content of scripts) {
    await page.addScriptTag({ content });
  }
  const actualVersion = await page.evaluate(sample => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useState } = React;
    const output = document.getElementById('cascader-load-owner-events');
    const trace = [];

    // Records the action independently of owner renders.
    function record(event) {
      trace.push(event);
      output.textContent = JSON.stringify(trace);
    }

    // Keeps the shape of the option payload alongside its revision markers.
    function markers(value) {
      if (Array.isArray(value)) {
        return value.map(markers);
      }
      return value && typeof value === 'object' ? value.marker : null;
    }

    // Changes the option and callbacks while the captured click is still running.
    function Owner() {
      const [revision, setRevision] = useState(0);
      const [mounted, setMounted] = useState(true);
      const settings = revision === 0 ? sample.initial : sample.committed;
      if (!mounted) {
        return null;
      }
      const options = revision > 0 && sample.remove === 'option'
        ? [{ value: 'other', label: 'Another option', marker: revision }]
        : [{ value: 'lazy', label: 'Lazy branch', marker: revision, isLeaf: false, ...settings.option }];

      return h(antd.ConfigProvider, { theme: { token: { motion: false } } }, h(antd.Cascader, {
        id: 'cascader-load-owner',
        className: 'load-owner-trigger',
        style: { width: 280 },
        placeholder: 'Choose branch',
        options,
        changeOnSelect: settings.changeOnSelect ?? false,
        multiple: settings.multiple ?? false,
        disabled: settings.disabled ?? false,
        loadData: path => {
          record(['load', markers(path)]);
          ReactDOM.flushSync(() => {
            setRevision(1);
            if (sample.remove === 'field') {
              setMounted(false);
            }
          });
          if (sample.remove === 'committed-field') {
            ReactDOM.flushSync(() => setMounted(false));
          }
        },
        onChange: (value, path) => record(['change', revision, value, markers(path)]),
        onOpenChange: open => record(['open', revision, open])
      }));
    }

    const root = ReactDOM.createRoot(document.getElementById('app'));
    ReactDOM.flushSync(() => root.render(h(Owner)));
    return antd.version;
  }, sample);
  assert.equal(actualVersion, version);
}

/** Captures one independent click and verifies source diagnostics. */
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
    const trace = await observeCascaderLoadOwner(page);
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
    for (const sample of cascaderLoadOwnerCases) {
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
