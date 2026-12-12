// Records values, panel composition, and interactions from the pinned React ColorPicker.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  colorProducerDefault, colorProducerPanels, colorProducerPresets, colorProducerViewport,
  observeColorRenderProducer
} from '../color-picker-render-producer-driver.ts';

/** Connects the same authored content and trace to the public UMD ColorPicker. */
async function mount(page, panel) {
  const version = await page.evaluate(({ panel, defaultValue, presets }) => {
    const { React, ReactDOM, antd } = window;
    const h = React.createElement;
    const trace = document.querySelector('[data-color-producer-events]');
    const events = [];

    /** Keeps the actual order of the source callbacks. */
    function record(event) {
      events.push(event);
      trace.textContent = JSON.stringify(events);
    }

    /** Returns a number, nested nodes, or an empty description for the live color. */
    function showText(color) {
      const hex = color.toHexString().toLowerCase();
      if (hex === defaultValue) {
        return 0;
      }
      if (hex === '#ff5500') {
        const label = h('strong', { key: 'label', 'data-produced-color-label': '' }, 'Color');
        return [label, [' ', hex, ' / ', 0, false]];
      }
      return null;
    }

    /** Composes the same panel variants using the source element and components. */
    function panelRender(original, { components: { Picker, Presets } }) {
      if (panel === 'empty') {
        return null;
      }

      const heading = h('label', { key: 'heading', 'data-produced-color-panel': '' },
        'Palette note', h('input', { 'aria-label': 'Palette note' }));
      const controls = panel === 'parts' ? [h(Presets, { key: 'presets' }), h(Picker, { key: 'picker' })]
        : [React.cloneElement(original, { key: 'original' })];
      return [heading, controls, 0, false];
    }

    const root = ReactDOM.createRoot(document.querySelector('#mount'));
    ReactDOM.flushSync(() => root.render(h(antd.ConfigProvider, { theme: { token: { motion: false } } },
      h(antd.ColorPicker, {
        defaultValue, presets, showText, panelRender,
        onOpenChange: open => record('open:' + open),
        onChange: (_color, css) => record('change:' + css),
        onChangeComplete: color => record('complete:' + color.toCssString())
      }))));
    return antd.version;
  }, { panel, defaultValue: colorProducerDefault, presets: colorProducerPresets });
  assert.equal(version, antDesignReactReference.version);
}

/** Uses a fresh browser document for each panel variant. */
async function capture(browser, scripts) {
  const cases = [];
  for (const panel of colorProducerPanels) {
    const { locale, timeZone } = antDesignReactReference;
    const page = await browser.newPage({ viewport: colorProducerViewport, locale, timezoneId: timeZone });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) errors.push(message.text());
    });
    try {
      await page.setContent('<div id="mount"></div><output data-color-producer-events>[]</output>');
      for (const content of scripts) await page.addScriptTag({ content });
      await mount(page, panel);
      const frames = await observeColorRenderProducer(page, panel);
      assert.deepEqual(errors, []);
      cases.push({ panel, frames });
    }
    finally {
      await page.close();
    }
  }
  return cases;
}

const output = process.argv[2];
assert.ok(output, 'Pass an output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const cases = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), cases);
  const reference = { ...antDesignReactReference, repeat: 2,
    viewport: colorProducerViewport, browser: browser.version() };
  const metadata = JSON.stringify(reference, null, 2).replaceAll('\n', '\n  ');
  const rows = cases.map(item => '    ' + JSON.stringify(item)).join(',\n');
  writeFileSync(output, '{\n  "reference": ' + metadata + ',\n  "cases": [\n' + rows + '\n  ]\n}\n');
}
finally {
  await browser.close();
}
