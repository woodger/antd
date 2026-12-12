// Records key ownership transitions from the verified published Ant Design React build.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  loadingBranches,
  observeTreeKeyRelease,
  observeTreeLoadedKeyRelease,
  observeTreeSelectKeyRelease,
  suppliedTreeKeys,
  treeKeyReleaseCases,
  treeKeyReleaseDefaults,
  treeSelectKeyReleaseCases,
  treeSelectLoadingBranches,
  treeSelectReleaseData
} from '../tree/tree-key-release-driver.ts';

const { version, locale, timeZone } = antDesignReactReference;
const viewport = { width: 900, height: 620 };

/** Mounts a React Tree or TreeSelect and an owner that can omit the controlled props. */
async function mount(page, scripts, scenario, sample) {
  await page.setContent('<div id="app"></div>');
  for (const content of scripts) {
    await page.addScriptTag({ content });
  }
  const actualVersion = await page.evaluate(options => {
    const { scenario, sample, initial, accepted, defaults, branches, selectNodes } = options;
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useRef, useState } = React;
    const events = [];
    const requests = new Map();

    // Captures callback payloads without modifying the requested controlled keys.
    function record(event) {
      events.push(event);
      document.getElementById('tree-release-events').textContent = JSON.stringify(events);
    }

    // Retains each request while ownership changes.
    function loadData(node) {
      const request = Promise.withResolvers();
      requests.set(node.key, request);
      record(['start', node.key]);
      return request.promise;
    }

    // Resolves only the currently pending request for a key.
    function finish(key) {
      const request = requests.get(key);
      if (!request) {
        throw new Error(`No pending load for ${key}`);
      }

      requests.delete(key);
      request.resolve();
    }

    // Omits controlled props at release so rc-tree permits local changes.
    function renderTree(owner) {
      const supplied = owner === 'released' ? {} : owner === 'accepted' ? accepted : initial;
      const loaded = owner === 'accepted' ? { loadedKeys: [0, 'known'] } : {};
      const loading = scenario === 'loading';
      const treeProps = loading
        ? {
          treeData: branches, defaultExpandedKeys: [0], ...loaded, loadData,
          onLoad: (keys, info) => record(['finish', info.node.key, keys])
        }
        : {
          ...defaults, ...supplied, multiple: scenario !== 'strict',
          checkStrictly: scenario === 'strict', autoExpandParent: scenario === 'auto-parent',
          onSelect: (keys, info) => record(['select', keys, info.node.key, info.selected]),
          onCheck: (keys, info) => record([
            'check', keys, info.node.key, info.checked, info.halfCheckedKeys ?? null
          ]),
          onExpand: (keys, info) => record(['expand', keys, info.node.key, info.expanded])
        };

      return h(antd.Tree, { ...treeProps, motion: false, virtual: false });
    }

    // Keeps the branches open through a loaded-key handoff and filters no search rows.
    function renderTreeSelect(owner, open, ref) {
      const { loading, treeDefaultExpandedKeys, treeDefaultExpandAll } = sample;
      const expansion = loading
        ? { treeExpandedKeys: owner === 'initial' ? [0] : [0, 'second'] }
        : owner === 'released' ? {} : { treeExpandedKeys: ['parent'] };
      const loaded = loading && owner === 'accepted' ? { treeLoadedKeys: [0, 'known'] } : {};

      return h(antd.TreeSelect, {
        open,
        ref,
        multiple: true,
        virtual: false,
        showSearch: { filterTreeNode: false },
        treeData: selectNodes,
        treeDefaultExpandedKeys,
        treeDefaultExpandAll,
        ...expansion,
        ...loaded,
        loadData: loading ? loadData : undefined,
        onTreeExpand: keys => record(['expand', keys]),
        onTreeLoad: keys => record(['finish', keys])
      });
    }

    // Renders the same owner controls for both widgets.
    function Owner() {
      const [owner, setOwner] = useState('initial');
      const [open, setOpen] = useState(true);
      const control = useRef(null);
      const loading = sample?.loading || scenario === 'loading';
      const widget = sample ? renderTreeSelect(owner, open, control) : renderTree(owner);

      return h('main', null,
        h(antd.ConfigProvider, { theme: { token: { motion: false } } }, widget),
        sample?.id === 'select-unseeded' && h('button', {
          id: 'close-select', onClick: () => setOpen(false)
        }, 'Close panel'),
        sample?.id === 'select-unseeded' && h('button', {
          id: 'expand-spare', onClick: () => control.current.scrollTo({ key: 'spare', autoExpand: true })
        }, 'Expand spare branch while closed'),
        sample?.id === 'select-unseeded' && h('button', {
          id: 'open-select', onClick: () => setOpen(true)
        }, 'Open panel'),
        loading && h('button', { id: 'finish-first', onClick: () => finish(0) },
          'Complete first branch'),
        loading && h('button', { id: 'finish-second', onClick: () => finish('second') },
          'Complete second branch'),
        h('button', { id: 'accept-tree-keys', onClick: () => setOwner('accepted') }, 'Supply new keys'),
        h('button', { id: 'release-tree-keys', onClick: () => setOwner('released') }, 'Release keys'),
        h('output', { id: 'tree-release-events', hidden: true }));
    }

    const root = ReactDOM.createRoot(document.getElementById('app'));
    ReactDOM.flushSync(() => root.render(h(Owner)));
    return antd.version;
  }, {
    scenario,
    sample,
    initial: suppliedTreeKeys(scenario, false),
    accepted: suppliedTreeKeys(scenario, true),
    defaults: treeKeyReleaseDefaults,
    branches: loadingBranches,
    selectNodes: sample?.loading ? treeSelectLoadingBranches : treeSelectReleaseData
  });
  assert.equal(actualVersion, version);
}

/** Captures one scenario and fails on unexpected source diagnostics. */
async function capture(browser, scripts, scenario, sample) {
  const page = await browser.newPage({ viewport, locale, timezoneId: timeZone });
  page.setDefaultTimeout(8_000);
  const diagnostics = [];
  page.on('pageerror', error => diagnostics.push(error.message));
  page.on('console', message => {
    if (['warning', 'error'].includes(message.type())) {
      diagnostics.push(message.text());
    }
  });

  try {
    await mount(page, scripts, scenario, sample);
    let steps;
    if (sample) {
      steps = sample.loading
        ? await observeTreeLoadedKeyRelease(page, 'tree-select')
        : await observeTreeSelectKeyRelease(page, sample);
    }
    else {
      steps = scenario === 'loading'
        ? await observeTreeLoadedKeyRelease(page)
        : await observeTreeKeyRelease(page);
    }
    assert.deepEqual(diagnostics, [], scenario);
    return { scenario, steps };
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
    for (const scenario of treeKeyReleaseCases) {
      samples.push(await capture(browser, scripts, scenario));
    }
    for (const sample of treeSelectKeyReleaseCases) {
      samples.push(await capture(browser, scripts, sample.id, sample));
    }
    runs.push(samples);
  }
  assert.deepEqual(runs[0], runs[1]);

  const reference = { ...antDesignReactReference, rcTree: '1.4.0', rcTreeSelect: '1.16.1', viewport,
    browser: browser.version(), repeat: runs.length };
  const header = JSON.stringify(reference, null, 2).replaceAll('\n', '\n  ');
  const samples = runs[0].map(({ scenario, steps }) => {
    const frames = steps.map(step => '        ' + JSON.stringify(step)).join(',\n');
    return `    {\n      "scenario": "${scenario}",\n      "steps": [\n${frames}\n      ]\n    }`;
  }).join(',\n');
  writeFileSync(output, `{\n  "reference": ${header},\n  "samples": [\n${samples}\n  ]\n}\n`);
}
finally {
  await browser.close();
}
