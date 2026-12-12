// Captures Tab selection and browser traversal from the verified React Select bundle.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  observeTabFocus, optionsForTab, tabCases, tabViewport
} from '../select/select-tab-focus-driver.ts';

/** Installs the application callbacks before focus or selection can change. */
function mount({ settings, options }) {
  const { createElement: h, forwardRef } = React;
  const { ConfigProvider, Select } = antd;
  const output = document.getElementById('events');
  const events = [];

  /** Exposes the callback arguments without inspecting React state. */
  function record(...event) {
    events.push(event);
    output.textContent = JSON.stringify(events);
  }

  /** Exercises default prevention, propagation and an explicit transfer of focus. */
  function onKey(event, hook) {
    if (event.key !== 'Tab') return;
    if (settings.cancel === hook) event.preventDefault();
    if (hook === 'input' && settings.cancel === 'stop') {
      event.preventDefault();
      event.stopPropagation();
    }
    record(hook, event.shiftKey, event.defaultPrevented);
    if (hook === 'root' && settings.footer) {
      event.preventDefault();
      document.getElementById('footer').focus();
    }
  }

  const Replacement = forwardRef((props, ref) => h('textarea', { ...props, ref }));
  const field = h(Select, {
    id: 'editor',
    defaultOpen: true,
    autoFocus: true,
    virtual: false,
    transitionName: '',
    open: settings.keepOpen,
    mode: settings.mode,
    defaultActiveFirstOption: settings.active,
    style: { width: 260 },
    options,
    components: settings.customInput ? { input: Replacement } : undefined,
    popupRender: settings.footer ? () => h('button', { id: 'footer' }, 'Footer') : undefined,
    showSearch: { onSearch: query => record('search', query) },
    onInputKeyDown: event => onKey(event, 'input'),
    onKeyDown: event => onKey(event, 'root'),
    onOpenChange: open => record('open', open),
    onChange: value => record('change', value),
    onSelect: (value, option) => record('select', value, option.label),
    onDeselect: (value, option) => record('deselect', value, option.label),
    onBlur: () => record('blur')
  });
  const root = ReactDOM.createRoot(document.getElementById('root'));
  const theme = { token: { motion: false } };
  ReactDOM.flushSync(() => root.render(h(ConfigProvider, { theme }, field)));
  return antd.version;
}

/** Checks the bundle identity and diagnostics on each independent editor mount. */
async function capture(browser, scripts) {
  const { locale, timeZone: timezoneId, version } = antDesignReactReference;
  const cases = {};
  for (const [id, settings] of Object.entries(tabCases)) {
    const page = await browser.newPage({ viewport: tabViewport, locale, timezoneId });
    const diagnostics = [];
    page.on('pageerror', error => diagnostics.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) diagnostics.push(message.text());
    });

    try {
      await page.setContent(`<!doctype html><button id="before">Before</button><div id="root"></div>
        <button id="after">After</button><button id="next">Next</button>
        <output id="events">[]</output>`);
      for (const script of scripts) await page.addScriptTag({ content: script });

      const options = optionsForTab(settings);
      const mountedVersion = await page.evaluate(mount, { settings, options });
      assert.equal(mountedVersion, version);

      cases[id] = await observeTabFocus(page, settings);
      assert.deepEqual(diagnostics, [], id);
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
  const repeated = await capture(browser, scripts);
  assert.deepEqual(repeated, cases);

  const reference = {
    ...antDesignReactReference,
    viewport: tabViewport,
    browser: browser.version(),
    repeat: 2
  };
  const header = JSON.stringify(reference, null, 2).replaceAll('\n', '\n  ');
  const samples = Object.entries(cases).map(([id, frames]) => {
    const lines = frames.map(frame => `      ${JSON.stringify(frame)}`).join(',\n');
    return `    ${JSON.stringify(id)}: [\n${lines}\n    ]`;
  });
  const json = `{\n  "reference": ${header},\n  "cases": {\n${samples.join(',\n')}\n  }\n}\n`;
  writeFileSync(output, json);
}
finally {
  await browser.close();
}
