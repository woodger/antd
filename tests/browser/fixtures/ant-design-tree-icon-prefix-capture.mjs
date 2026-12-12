// Captures Tree, DirectoryTree, and the portaled TreeSelect switchers from Ant Design React.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  observeTreeIcons, treeIconNodes, treeIconProfiles, treeIconTheme
} from '../tree/tree-icon-prefix-driver.ts';

const viewport = { width: 1170, height: 1050 };

/** Runs the verified script bytes against a fresh document for each observation. */
async function prepare(page, scripts, markup) {
  await page.setContent(markup);
  for (const content of scripts) {
    await page.addScriptTag({ content });
  }
}

/** Mounts the public components with an external popup container and controlled load settlement. */
async function mount(page, scripts, profile) {
  await prepare(page, scripts, '<div id="mount"></div>');

  const version = await page.evaluate(({ theme, nodes, profile }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useMemo, useRef, useState } = React;
    const { ConfigProvider, Tree, TreeSelect } = antd;
    const prefixCls = profile.id === 'local' ? profile.tree : undefined;
    const props = { prefixCls, treeData: nodes, defaultExpandedKeys: ['open'] };
    const getPopupContainer = () => document.getElementById('tree-icon-portal');

    /** Holds the selections and loads in the same owner when the namespace changes. */
    function Fixture() {
      const [namespace, setNamespace] = useState('glyph');
      const [loaded, setLoaded] = useState(false);
      const [choice, setChoice] = useState('');
      const [waiting] = useState(() => new Map());
      const requests = useRef([]).current;

      /** Logs calls outside React state so instrumentation leaves the pending update alone. */
      function load(widget) {
        requests.push(widget);
        document.getElementById('tree-icon-requests').textContent = JSON.stringify(requests);
        const pending = waiting.get(widget);
        if (pending) {
          return pending.promise;
        }

        const nextLoad = Promise.withResolvers();
        waiting.set(widget, nextLoad);
        return nextLoad.promise;
      }

      /** Commits the child data before resolving the pending jobs. */
      function finish() {
        ReactDOM.flushSync(() => setLoaded(true));
        for (const { resolve } of waiting.values()) resolve();
        waiting.clear();
      }

      const pendingTree = { key: 'pending', title: 'Pending tree branch', isLeaf: false };
      const pendingChoice = { value: 'pending', title: 'Pending choice branch', isLeaf: false };
      const treeData = useMemo(() => [loaded ? { ...pendingTree, children: [
        { key: 'loaded', title: 'Loaded tree file' }
      ] } : pendingTree], [loaded]);
      const choices = useMemo(() => [...nodes, loaded ? { ...pendingChoice, children: [
        { value: 'loaded', title: 'Loaded choice file' }
      ] } : pendingChoice], [loaded]);

      return h('main', { 'data-tree-icon-namespace': namespace },
        h('input', { 'aria-label': 'Tree icon prefix', defaultValue: 'glyph',
          onInput: event => setNamespace(event.currentTarget.value) }),
        h('button', { id: 'tree-icon-finish', type: 'button', onClick: finish }, 'Finish icon loads'),
        h('output', { id: 'tree-icon-requests' }, JSON.stringify(requests)),
        h('output', { id: 'tree-icon-choice' }, choice),
        h('div', { id: 'tree-icon-portal' }),
        h(ConfigProvider, { prefixCls: profile.root, direction: profile.direction,
          iconPrefixCls: namespace, theme, getPopupContainer },
        h(ConfigProvider, { iconPrefixCls: '' },
          h('section', { id: 'tree-icon-base' }, h(Tree, { ...props, draggable: true })),
          h('section', { id: 'tree-icon-lines' }, h(Tree, { ...props, showLine: { showLeafIcon: true } })),
          h('section', { id: 'tree-icon-directory' }, h(Tree.DirectoryTree, props)),
          h('section', { id: 'tree-icon-inferred' }, h(Tree.DirectoryTree, {
            prefixCls, treeData: [{ key: 'inferred', title: 'Inferred file' }]
          })),
          h('section', { id: 'tree-icon-loading' }, h(Tree, {
            prefixCls, treeData, loadData: () => load('tree')
          })),
          h(TreeSelect, { 'aria-label': 'Icon choices', treeData: choices, style: { width: 240 },
            treeDefaultExpandedKeys: ['open'], loadData: () => load('choice'),
            onChange: value => setChoice(value) })),
        h(ConfigProvider, { iconPrefixCls: 'anticon' },
          h('section', { id: 'tree-icon-reset' }, h(Tree, { prefixCls, treeData: nodes })))));
    }

    const root = ReactDOM.createRoot(document.getElementById('mount'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, { theme: treeIconTheme, nodes: treeIconNodes, profile });
  assert.equal(version, antDesignReactReference.version);
}

/** Captures each namespace in a fresh page so stylesheet caches cannot mix the profiles. */
async function capture(browser, scripts) {
  const { locale, timeZone: timezoneId } = antDesignReactReference;
  const cases = {};
  for (const profile of treeIconProfiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId });
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['error', 'warning'].includes(message.type())) errors.push(message.text());
    });

    try {
      await mount(page, scripts, profile);
      cases[profile.id] = await observeTreeIcons(page, profile.tree, `${profile.root}-select-tree`);
      assert.deepEqual(errors, [], profile.id);
    }
    catch (error) {
      throw new Error(profile.id, { cause: error });
    }
    finally {
      await page.close();
    }
  }
  return cases;
}

/** Reproduces TreeSelect's loader re-entry with stable data, callback, and pending promise. */
async function captureReactiveLoad(browser, scripts, reactive) {
  const page = await browser.newPage({ viewport });
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    await prepare(page, scripts, '<div id="mount"></div><output id="calls">0</output>');
    await page.evaluate(reactive => {
      const { React, ReactDOM, antd } = window;
      const { createElement: h, useCallback, useState } = React;
      const treeData = [{ value: 'folder', title: 'Folder', isLeaf: false }];
      const pending = new Promise(() => {});
      const calls = document.getElementById('calls');
      let invocations = 0;

      /** Optionally updates the owner synchronously from a loader for one branch. */
      function Owner() {
        const [count, setCount] = useState(0);
        const load = useCallback(() => {
          invocations += 1;
          calls.textContent = String(invocations);
          if (reactive) setCount(value => value + 1);
          return pending;
        }, []);
        return h(React.Fragment, null, h('output', null, count), h(antd.TreeSelect, {
          treeData, loadData: load, style: { width: 240 }, 'aria-label': 'Reactive loader'
        }));
      }

      const root = ReactDOM.createRoot(document.getElementById('mount'));
      ReactDOM.flushSync(() => root.render(h(Owner)));
    }, reactive);
    await page.getByRole('combobox', { name: 'Reactive loader', exact: true }).click();
    await page.locator('.ant-select-tree-switcher_close').click();
    await page.evaluate(() => new Promise(resolve => {
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
    }));

    const calls = Number(await page.locator('#calls').textContent());
    return { reactive, calls, errors };
  }
  finally {
    await page.close();
  }
}

const output = process.argv[2];
assert.ok(output, 'Pass the reference output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
  args: process.platform === 'linux' ? ['--enable-gpu', '--use-angle=vulkan'] : ['--enable-gpu']
});
try {
  const cases = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), cases);
  assert.deepEqual(cases.local, cases.canonical);
  const reactiveLoad = [
    await captureReactiveLoad(browser, scripts, false), await captureReactiveLoad(browser, scripts, true)
  ];
  assert.deepEqual([
    await captureReactiveLoad(browser, scripts, false), await captureReactiveLoad(browser, scripts, true)
  ], reactiveLoad);
  assert.deepEqual(reactiveLoad[0].errors, []);
  assert.equal(reactiveLoad[1].errors.length, 1);
  assert.match(reactiveLoad[1].errors[0], /Minified React error #185/);
  const reference = { ...antDesignReactReference, viewport, repeat: 2, profiles: treeIconProfiles };
  const directions = { ltr: cases.canonical, rtl: cases['provider-rtl'] };
  writeFileSync(output, JSON.stringify({ reference, directions, reactiveLoad }, null, 2) + '\n');
}
finally {
  await browser.close();
}
