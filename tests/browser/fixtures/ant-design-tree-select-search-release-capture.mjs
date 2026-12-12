// Captures active nodes and Enter selection after the query owner releases control.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import { drainSelectSurface } from '../select-surface-driver.ts';
import {
  actOnSearchRelease, initialSelection, readSearchRelease, searchReleaseCases, searchReleaseNodes
} from '../tree-select/tree-select-search-release-driver.ts';

const viewport = { width: 960, height: 640 };

/** Mounts the source TreeSelect and an owner that can release its query. */
function mount({ settings, treeData, defaultValue }) {
  const { createElement: h, useState } = React;
  const { ConfigProvider, TreeSelect } = antd;
  // Forward the editor ref so the original control manages focus after clearing.
  const Textarea = React.forwardRef((props, ref) => h('textarea', { ...props, ref }));
  const events = [];
  const output = document.getElementById('tree-release-events');

  /** Records public events at the gesture that caused them. */
  function record(...event) {
    events.push(event);
    output.textContent = JSON.stringify(events);
  }

  /** Controls the tree and optionally accepts the requested query and visibility changes. */
  function Fixture() {
    const [query, setQuery] = useState(settings.initialQuery);
    const [open, setOpen] = useState(settings.initialOpen ?? true);
    const [searchMode, setSearchMode] = useState('enabled');

    /** Exercises a synchronous release from an input event. */
    function onSearch(next) {
      record('search', next);
      if (settings.acceptQuery) setQuery(next);
      if (settings.releaseInSearch && query !== undefined) {
        ReactDOM.flushSync(() => setQuery(undefined));
      }
    }

    const field = h(TreeSelect, {
      id: 'tree-release-editor', treeData, defaultValue, multiple: settings.multiple,
      open, treeCheckable: settings.checkable, virtual: false, transitionName: '', style: { width: 260 },
      allowClear: settings.withPrompt,
      placeholder: settings.withPrompt
        ? h('strong', { id: 'tree-release-prompt' }, 'Choose node') : undefined,
      components: settings.textarea ? { input: Textarea } : undefined,
      showSearch: searchMode !== 'disabled' && {
        searchValue: query, autoClearSearchValue: settings.autoClearSearchValue, onSearch,
        filterTreeNode: searchMode === 'unfiltered' ? false : undefined
      },
      onChange: value => record('change', value),
      onOpenChange(next) {
        record('open', next);
        if (settings.acceptOpen) setOpen(next);
      }
    });
    return h(React.Fragment, null,
      h(ConfigProvider, { theme: { token: { motion: false } } }, field),
      h('button', { 'data-tree-release': 'disable', onClick: () => setSearchMode('disabled') }),
      h('button', { 'data-tree-release': 'enable', onClick: () => setSearchMode('enabled') }),
      h('button', { 'data-tree-release': 'unfilter', onClick: () => setSearchMode('unfiltered') }),
      h('button', { 'data-tree-release': 'close', onClick: () => setOpen(false) }, 'Close tree'),
      h('button', { 'data-tree-release': 'reopen', onClick: () => setOpen(true) }, 'Open tree'),
      h('button', { 'data-tree-release': 'hold', onClick: () => setQuery('') }, 'Control query'),
      h('button', { 'data-tree-release': 'release', onClick: () => setQuery(undefined) },
        'Release query')
    );
  }

  const root = ReactDOM.createRoot(document.getElementById('root'));
  ReactDOM.flushSync(() => root.render(h(Fixture)));
  return antd.version;
}

/** Replays the same owner updates and physical editor gestures for every profile. */
async function capture(browser, scripts) {
  const { locale, timeZone: timezoneId, version } = antDesignReactReference;
  const cases = {};
  for (const [id, settings] of Object.entries(searchReleaseCases)) {
    const page = await browser.newPage({ viewport, locale, timezoneId });
    page.setDefaultTimeout(7500);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) errors.push(message.text());
    });

    try {
      await page.setContent(`<!doctype html><div id="root"></div>
        <output id="tree-release-events">[]</output>`);
      for (const script of scripts) await page.addScriptTag({ content: script });
      const actual = await page.evaluate(mount, {
        settings, treeData: searchReleaseNodes, defaultValue: initialSelection(settings)
      });
      assert.equal(actual, version);
      const frames = [];
      for (const step of settings.steps) {
        await actOnSearchRelease(page, step);
        await drainSelectSurface(page);
        frames.push({ step, ...await readSearchRelease(page) });
      }
      assert.deepEqual(errors, [], id);
      cases[id] = frames;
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
  const reference = { ...antDesignReactReference, viewport, browser: browser.version(), repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
