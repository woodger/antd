// Measures the live Cascader menu with the verified React bundle and physical key events.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  cascaderLiveCases, cascaderLiveViewport, cascaderMissingPath, makeCascaderOptions, observeCascaderLiveOptions
} from '../cascader/cascader-live-options-driver.ts';

/** Mounts the owner and picker together so the same input can receive live option updates. */
function mount({ settings, initial, updated, controlled }) {
  const { createElement: h, forwardRef, useState } = React;
  const { ConfigProvider, Cascader } = antd;
  const Replacement = forwardRef((props, ref) => h('input', { ...props, ref }));
  const output = document.getElementById('cascader-live-events');
  const events = [];

  /** Keeps public callbacks in their original order for each gesture. */
  function record(...entry) {
    events.push(entry);
    output.textContent = JSON.stringify(events);
  }

  /** Retains the field and editor when the owner replaces the options. */
  function Fixture() {
    const [options, setOptions] = useState(initial);
    const [enabled, setEnabled] = useState(true);
    const trackSearch = settings.steps.includes('disable-search');

    /** Publishes the new tree before the current Enter reaches the popup. */
    function editorKey(event) {
      if (settings.updateOnEnter && event.key === 'Enter') {
        record('owner');
        ReactDOM.flushSync(() => setOptions(updated));
      }
    }

    const field = h(Cascader, {
      id: 'cascader-live-editor', options, value: controlled, defaultOpen: true,
      defaultValue: settings.selectedSouth ? [1] : undefined,
      displayRender: settings.selectedSouth
        ? labels => h('span', { id: 'cascader-live-selection' }, labels.join(' / ')) : undefined,
      placeholder: trackSearch ? h('strong', { id: 'cascader-live-prompt' }, 'Choose path') : undefined,
      notFoundContent: trackSearch ? 'No matches' : undefined,
      showSearch: !trackSearch || enabled && {
        searchValue: settings.searchValue,
        onSearch: text => record('search', text)
      },
      style: { width: 260 }, multiple: settings.multiple, changeOnSelect: settings.changeOnSelect,
      components: settings.customInput ? { input: Replacement } : undefined,
      onInputKeyDown: editorKey,
      onChange: (value, selected) => record('change', value, selected),
      onOpenChange: open => record('open', open),
      onBlur: () => record('blur')
    });
    return h(React.Fragment, null,
      h('button', { id: 'cascader-live-update', type: 'button', onClick: () => setOptions(updated) }, 'Update options'),
      h('button', { id: 'cascader-live-restore', type: 'button', onClick: () => setOptions(initial) }, 'Restore options'),
      h('button', {
        id: 'cascader-live-disable-search', type: 'button', onClick: () => setEnabled(false)
      }, 'Disable search'),
      h('button', {
        id: 'cascader-live-enable-search', type: 'button', onClick: () => setEnabled(true)
      }, 'Enable search'),
      h(ConfigProvider, {
        theme: { token: { motion: false } }, direction: settings.rtl ? 'rtl' : 'ltr'
      }, field));
  }

  const root = ReactDOM.createRoot(document.getElementById('root'));
  ReactDOM.flushSync(() => root.render(h(Fixture)));
  return antd.version;
}

/** Runs each scenario in a fresh page with deterministic locale and viewport. */
async function capture(browser, scripts) {
  const { version, locale, timeZone: timezoneId } = antDesignReactReference;
  const cases = {};
  for (const [name, settings] of Object.entries(cascaderLiveCases)) {
    const page = await browser.newPage({ viewport: cascaderLiveViewport, locale, timezoneId });
    const diagnostics = [];
    page.on('pageerror', error => diagnostics.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) diagnostics.push(message.text());
    });

    try {
      await page.setContent('<!doctype html><div id="root"></div><output id="cascader-live-events">[]</output>');
      for (const content of scripts) await page.addScriptTag({ content });
      const sourceVersion = await page.evaluate(mount, {
        settings, initial: makeCascaderOptions(), updated: makeCascaderOptions(settings.update),
        controlled: settings.keepMissingValue ? cascaderMissingPath : undefined
      });
      assert.equal(sourceVersion, version);
      cases[name] = await observeCascaderLiveOptions(page, settings);
      assert.deepEqual(diagnostics, [], name);
    }
    finally {
      await page.close();
    }
  }
  return cases;
}

const [output] = process.argv.slice(2);
assert.ok(output, 'Pass the reference output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const cases = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), cases);
  const reference = {
    ...antDesignReactReference, viewport: cascaderLiveViewport, browser: browser.version(), repeat: 2
  };
  const header = JSON.stringify(reference, null, 2).replaceAll('\n', '\n  ');
  const samples = Object.entries(cases).map(([name, frames]) => {
    const lines = frames.map(frame => `      ${JSON.stringify(frame)}`).join(',\n');
    return `    ${JSON.stringify(name)}: [\n${lines}\n    ]`;
  });
  writeFileSync(output, `{\n  "reference": ${header},\n  "cases": {\n${samples.join(',\n')}\n  }\n}\n`);
}
finally {
  await browser.close();
}
