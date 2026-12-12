// Records TreeSelect branch, leaf, and row renderers in the published React build.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import { readTreeSelectGraphics } from '../tree-select/tree-select-graphics-driver.ts';

const viewport = { width: 880, height: 600 };
const profiles = ['provider', 'local', 'results', 'leaf', 'data', 'declarations', 'lazy', 'lazy-own'];

/** Mounts one controlled example while keeping the same owner through updates. */
async function mount(page, scripts, profile) {
  await page.setContent(`<!doctype html><main id="mount"></main>
    <button id="update">Update renderer</button><button id="resolve">Resolve branch</button>`);
  for (const content of scripts) await page.addScriptTag({ content });

  const version = await page.evaluate(profile => {
    const { React, ReactDOM, antd } = globalThis;
    const h = React.createElement;
    const root = ReactDOM.createRoot(document.getElementById('mount'));
    const events = [];
    const request = Promise.withResolvers();
    const lazy = profile === 'lazy' || profile === 'lazy-own';
    let updated = false;
    let loaded = false;
    globalThis.readGraphicsEvents = () => [...events];

    /** Keeps the source data's custom caption available alongside the node state. */
    function node(value, title, caption, properties = {}) {
      return { key: value, value, title, caption, 'data-graphics-row': value, ...properties };
    }

    /** Describes branch state without relying on framework-specific props or refs. */
    function branch(label, info) {
      return [label, [info.caption, ':', info.expanded ? 'open' : 'closed']];
    }

    /** Passes current expansion and loading to an own node switcher. */
    function ownSwitcher(info) {
      return [branch('own ', info), ':', Number(info.loading)];
    }

    /** Provides each empty result to the shared switcher of a different branch. */
    function switcherResult(info) {
      if (info.caption === 'A') return undefined;
      if (info.caption === 'B') return null;
      if (info.caption === 'N') return false;
      return 0;
    }

    /** Builds source rows and retains the original Node renderer props. */
    function rows() {
      if (lazy) {
        return [node('wait', 'Wait', 'W', {
          isLeaf: false,
          switcherIcon: profile === 'lazy-own' ? ownSwitcher : undefined,
          children: loaded ? [node('later', 'Later', 'L', { isLeaf: true })] : undefined
        })];
      }

      const own = profile === 'data' || profile === 'declarations';
      const first = node('first', 'First', 'F', {
        isLeaf: true,
        ...(own ? {
          icon: info => ['icon ', [info.caption, ':', Number(info.selected)]],
          switcherIcon: info => ['leaf ', [info.caption, ':', Number(info.isLeaf)]]
        } : {})
      });
      const visible = [
        node('a', 'Alpha', 'A', { children: [first], switcherIcon: own ? () => false : undefined }),
        node('b', 'Beta', 'B', {
          children: [node('second', 'Second', 'S', { isLeaf: true })],
          switcherIcon: own ? ownSwitcher : undefined
        })
      ];

      if (profile === 'results') {
        visible.push(node('nil', 'Nil', 'N', { children: [node('third', 'Third', 'T')] }));
        visible.push(node('zero', 'Zero', 'Z', { children: [node('fourth', 'Fourth', 'Q')] }));
      }
      return visible;
    }

    /** Supplies the same original data via the public declarative API. */
    function declaration({ children, ...props }) {
      return h(antd.TreeSelect.TreeNode, props, children?.map(declaration));
    }

    /** Updates the supplied producer without replacing the input or its selection. */
    function render() {
      const data = rows();
      const local = profile === 'local' ? info => branch(updated ? 'updated ' : 'local ', info)
        : profile === 'results' ? switcherResult : undefined;
      const treeLine = profile === 'leaf' ? {
        showLeafIcon: info => info.caption === 'F' ? ['line ', [info.caption, ':', Number(info.isLeaf)]]
          : null
      } : false;
      const treeSelect = profile === 'leaf' ? undefined : {
        switcherIcon: info => branch('provider ', info)
      };
      const props = {
        defaultOpen: true, defaultValue: lazy ? undefined : 'first', virtual: false,
        showSearch: { filterTreeNode: false }, treeDefaultExpandedKeys: lazy ? [] : ['a', 'b'],
        treeLine, treeIcon: true, switcherIcon: local, style: { width: 300, marginTop: 50 },
        onTreeExpand: keys => events.push(['expand', keys]),
        onTreeLoad: keys => events.push(['loaded', keys]),
        loadData: lazy ? info => {
          events.push(['load', info.key]);
          return request.promise;
        } : undefined
      };
      const field = profile === 'declarations' ? h(antd.TreeSelect, props, data.map(declaration))
        : h(antd.TreeSelect, { ...props, treeData: data });
      ReactDOM.flushSync(() => root.render(h(antd.ConfigProvider, {
        theme: { token: { motion: false } }, treeSelect
      }, field)));
    }

    document.getElementById('update').onclick = () => {
      updated = true;
      render();
    };
    document.getElementById('resolve').onclick = () => {
      loaded = true;
      render();
      request.resolve();
    };
    render();
    return antd.version;
  }, profile);
  assert.equal(version, antDesignReactReference.version);
}

/** Replaces a live branch renderer while retaining the open field and draft. */
async function measureUpdate(page) {
  const input = page.getByRole('combobox');
  const editor = await input.elementHandle();
  const switcher = page.locator('[data-graphics-row="a"] .ant-select-tree-switcher');
  const initial = await switcher.elementHandle();
  await input.fill('draft');
  await page.locator('#update').dispatchEvent('click');
  await switcher.getByText('updated A:open').waitFor();
  const rows = await page.evaluate(readTreeSelectGraphics);
  const state = await input.evaluate((node, original) => ({
    editorRetained: node === original, focused: node === document.activeElement, draft: node.value
  }), editor);
  return { rows, ...state, switcherRetained: await switcher.evaluate((node, old) => node === old, initial) };
}

/** Observes loader ownership and the graphic while the branch is waiting for data. */
async function measureLoad(page, own) {
  const switcher = page.locator('[data-graphics-row="wait"] .ant-select-tree-switcher');
  await switcher.click();
  if (own) await switcher.getByText('own W:open:1').waitFor();
  else await switcher.locator('.ant-select-tree-switcher-loading-icon').waitFor();
  const waiting = await page.evaluate(readTreeSelectGraphics);
  await page.locator('#resolve').dispatchEvent('click');
  await page.locator('[data-graphics-row="later"]').waitFor();
  await page.waitForFunction(() => readGraphicsEvents().some(([name]) => name === 'loaded'));
  const loaded = await page.evaluate(readTreeSelectGraphics);
  return { waiting, loaded, events: await page.evaluate(() => readGraphicsEvents()) };
}

/** Replays an independent page for every configuration. */
async function capture(browser, scripts) {
  const cases = [];
  for (const profile of profiles) {
    const { locale, timeZone } = antDesignReactReference;
    const page = await browser.newPage({ viewport, locale, timezoneId: timeZone });
    page.setDefaultTimeout(6000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    try {
      await mount(page, scripts, profile);
      await page.locator('[data-graphics-row]').first().waitFor();
      const rows = await page.evaluate(readTreeSelectGraphics);
      assert.ok(rows.length, profile);
      const updated = profile === 'local' ? await measureUpdate(page) : undefined;
      const lazy = profile.startsWith('lazy') ? await measureLoad(page, profile === 'lazy-own') : undefined;
      assert.deepEqual(errors, []);
      cases.push({ profile, rows, updated, lazy });
    }
    finally {
      await page.close();
    }
  }
  return cases;
}

const output = process.argv[2];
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
