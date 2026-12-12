// Records focus, search, and callback order against the verified React TreeSelect bundle.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { runInContext } from 'node:vm';
import { chromium } from '@playwright/test';
import {
  antDesignReactReference, createAntDesignReactServerContext, loadAntDesignReactScripts
} from './ant-design-react-source.mjs';
import {
  observeTreeSelectTabFocus, tabFocusCases, tabFocusNodes, tabFocusViewport
} from '../tree-select/tree-select-tab-focus-driver.ts';

/** Mounts the corresponding React editor, popup, and controlled owner in the browser. */
function mount({ settings, treeData }) {
  const { createElement: h, forwardRef, useState } = React;
  const { ConfigProvider, TreeSelect } = antd;
  const Replacement = forwardRef((props, ref) => h('input', { ...props, ref }));
  const output = document.getElementById('tree-tab-events');
  const events = [];

  /** Serializes public events for observation through the same DOM reader. */
  function record(...event) {
    events.push(event);
    output.textContent = JSON.stringify(events);
  }

  /** Runs the same query and focus ownership decisions at the public callback boundary. */
  function Fixture() {
    const [query, setQuery] = useState(settings.queryOwner === 'reject' ? 'beta' : '');

    /** Accepts an edit or reset only in the profile that delegates the query to the owner. */
    function onSearch(next) {
      record('search', next);
      if (settings.queryOwner === 'accept') setQuery(next);
    }

    /** Lets the authored hook cancel Tab or focus the popup footer. */
    function onKey(event, hook) {
      if (event.key !== 'Tab') return;
      if (settings.cancel === hook) event.preventDefault();
      record(hook, event.shiftKey, event.defaultPrevented);
      if (hook === 'root' && settings.popupFocus) {
        event.preventDefault();
        document.getElementById('tree-tab-footer')?.focus();
      }
    }

    /** Supplies an owned focus target alongside the tree. */
    function renderPopup(origin) {
      return h(React.Fragment, null, origin,
        h('button', { id: 'tree-tab-footer', type: 'button' }, 'Popup footer'));
    }

    const field = h(TreeSelect, {
      id: 'tree-tab-editor', defaultOpen: true, open: settings.keepOpen, virtual: false,
      style: { width: 260 }, treeData, multiple: settings.multiple, treeCheckable: settings.checkable,
      popupRender: settings.popupFocus ? renderPopup : undefined,
      components: settings.customInput ? { input: Replacement } : undefined,
      showSearch: {
        searchValue: settings.queryOwner ? query : undefined,
        autoClearSearchValue: settings.autoClear,
        onSearch
      },
      onInputKeyDown: event => onKey(event, 'input'),
      onKeyDown: event => onKey(event, 'root'),
      onOpenChange: open => record('open', open),
      onChange: value => record('change', value),
      onBlur: () => record('blur')
    });

    return h(React.Fragment, null,
      h('button', { id: 'tree-tab-before', type: 'button' }, 'Before'),
      h(ConfigProvider, { theme: { token: { motion: false } } }, field),
      h('button', { id: 'tree-tab-after', type: 'button' }, 'After'));
  }

  const root = ReactDOM.createRoot(document.getElementById('root'));
  ReactDOM.flushSync(() => root.render(h(Fixture)));
  return antd.version;
}

/** Reads observations from a new React mount for each physical focus gesture. */
async function capture(browser, scripts) {
  const { locale, timeZone: timezoneId, version } = antDesignReactReference;
  const cases = {};
  for (const [id, settings] of Object.entries(tabFocusCases)) {
    const page = await browser.newPage({ viewport: tabFocusViewport, locale, timezoneId });
    const diagnostics = [];
    page.on('pageerror', error => diagnostics.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) diagnostics.push(message.text());
    });

    try {
      await page.setContent('<!doctype html><div id="root"></div><output id="tree-tab-events">[]</output>');
      for (const script of scripts) await page.addScriptTag({ content: script });
      assert.equal(await page.evaluate(mount, { settings, treeData: tabFocusNodes }), version);
      cases[id] = await observeTreeSelectTabFocus(page, settings);
      assert.deepEqual(diagnostics, [], id);
    }
    finally {
      await page.close();
    }
  }
  return cases;
}

/** Records the initial multiple editor text before React enables its client popup. */
function captureServer() {
  const context = createAntDesignReactServerContext();
  const samples = runInContext(String.raw`JSON.stringify([
    { open: false, autoClearSearchValue: true },
    { open: false, autoClearSearchValue: false },
    { open: true, autoClearSearchValue: true }
  ].map(settings => {
    let searchCalls = 0;
    const body = ReactDOMServer.renderToString(React.createElement(antd.TreeSelect, {
      id: 'tree-tab-ssr', multiple: true, open: settings.open,
      showSearch: {
        searchValue: 'beta', autoClearSearchValue: settings.autoClearSearchValue,
        onSearch: () => { searchCalls += 1; }
      }
    }));
    const editor = body.match(/<input\b[^>]*\bid="tree-tab-ssr"[^>]*>/)?.[0];
    const query = editor?.match(/\bvalue="([^"]*)"/)?.[1];
    if (query === undefined) throw new Error('Missing the React server editor');
    return { ...settings, query, searchCalls };
  }))`, context);
  return JSON.parse(samples);
}

const [output] = process.argv.slice(2);
assert.ok(output, 'Pass the reference output path');
const server = captureServer();
assert.deepEqual(captureServer(), server);
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const cases = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), cases);
  const reference = {
    ...antDesignReactReference, viewport: tabFocusViewport, browser: browser.version(), repeat: 2
  };
  const header = JSON.stringify(reference, null, 2).replaceAll('\n', '\n  ');
  const samples = Object.entries(cases).map(([id, frames]) => {
    const lines = frames.map(frame => `      ${JSON.stringify(frame)}`).join(',\n');
    return `    ${JSON.stringify(id)}: [\n${lines}\n    ]`;
  });
  const initialEditors = server.map(sample => `    ${JSON.stringify(sample)}`);
  writeFileSync(output, `{\n  "reference": ${header},\n  "cases": {\n${samples.join(',\n')}\n  },`
    + `\n  "server": [\n${initialEditors.join(',\n')}\n  ]\n}\n`);
}
finally {
  await browser.close();
}
