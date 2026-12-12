// Captures asynchronous tree load callbacks from the published Ant Design runtime.
import { strict as assert } from 'node:assert';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import keyboard from '../../reference/ant-design-picker-keyboard-reference.json' with { type: 'json' };
import editor from '../../reference/ant-design-picker-editor-options-reference.json' with { type: 'json' };
import { observeTreeLoadOwner, treeLoadCases } from '../tree/tree-load-owner-driver.ts';

const { version, revision, archives, locale, timeZone } = keyboard.reference;
const { dayjs: dayjsPin } = editor.reference;
const viewport = { width: 1024, height: 720 };

// Identifies the npm archives and individual scripts used in the browser.
function digest(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

// Runs the pinned extracted script only after verifying its archive and bytes.
function loadScript({ name, member, sha256, scriptSha256 }) {
  const archive = '.upstream/artifacts/' + name;
  assert.equal(digest(readFileSync(archive)), sha256, archive);
  const bytes = execFileSync('tar', ['-xOzf', archive, member], { maxBuffer: 16 * 1024 ** 2 });
  assert.equal(digest(bytes), scriptSha256, member);
  return bytes.toString();
}

// Mounts one published component and a controlled owner with deferred per-node requests.
async function mount(page, scripts, widget) {
  await page.setContent('<div id="app"></div>');
  for (const content of scripts) await page.addScriptTag({ content });
  const actual = await page.evaluate(widget => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useState } = React;
    const requests = new Map();
    const events = [];
    let originalA;

    // Appends one trace entry without requesting an owner render.
    function record(event) {
      events.push(event);
      document.getElementById('tree-load-events').textContent = JSON.stringify(events);
    }

    // Records custom data and the state of the node at its load boundary.
    function recordNode(node) {
      return [node.key, node.payload, node.expanded, node.loaded, node.loading];
    }

    // Completes a particular request so the driver can vary settlement order.
    function settle(key, error) {
      const request = requests.get(key);
      if (!request) throw new Error(`Missing pending branch ${key}`);
      if (error) request.reject(error);
      else request.resolve();
    }

    // Keeps callback and node payloads specific to the render that created them.
    function Fixture() {
      const [owner, setOwner] = useState(0);
      const [expanded, setExpanded] = useState([]);
      const [loaded, setLoaded] = useState(['known-0']);
      const [query, setQuery] = useState('');
      const treeData = [0, 'b', 'r'].map(key => ({
        key, value: key, title: `Branch ${key}/${owner}`, payload: `payload-${key}/${owner}`
      }));

      // Holds each branch until a fixture control completes its current request.
      function loadData(node) {
        const request = Promise.withResolvers();
        requests.set(node.key, request);
        if (node.key === 0) {
          originalA ??= request;
        }
        record(['start', owner, ...recordNode(node)]);
        return request.promise;
      }

      // Records the extra event from rc-tree even when TreeSelect types expose only keys.
      function onLoad(keys, info) {
        const event = info ? [info.event, ...recordNode(info.node)] : [];
        record(['finish', owner, keys, ...event]);
        setLoaded(keys);
      }

      // Commits new callbacks and controlled keys before resolving the old request.
      function finishBranch(key, next, keys) {
        ReactDOM.flushSync(() => {
          setOwner(next);
          setLoaded(keys);
        });
        settle(key);
      }

      const widgetElement = widget === 'tree'
        ? h(antd.Tree, { treeData, loadData, onLoad, expandedKeys: expanded, loadedKeys: loaded,
          motion: false, virtual: false })
        : h(antd.TreeSelect, { treeData, loadData, onTreeLoad: onLoad, treeExpandedKeys: expanded,
          treeLoadedKeys: loaded, open: true, virtual: false,
          showSearch: { searchValue: query }, notFoundContent: 'No matching branches' });

      return h('main', null,
        h(antd.ConfigProvider, { theme: { token: { motion: false } } }, widgetElement),
        h('button', { id: 'start-a', onClick: () => setExpanded([0]) }, 'Expand first branch'),
        h('button', { id: 'start-b', onClick: () => {
          setOwner(1);
          setExpanded([0, 'b']);
          setLoaded(['known-1']);
        } }, 'Expand second branch'),
        h('button', { id: 'finish-b', onClick: () => finishBranch('b', 2, ['known-2', 'known-2']) },
          'Finish second branch'),
        h('button', { id: 'finish-a', onClick: () => finishBranch(0, 3, [...loaded, 'known-3']) },
          'Finish first branch'),
        h('button', { id: 'start-retry', onClick: () => setExpanded(['r']) }, 'Expand retry branch'),
        h('button', { id: 'reject-retry', onClick: () => settle('r', new Error('Request rejected')) },
          'Reject first attempt'),
        h('button', { id: 'finish-retry', onClick: () => settle('r') }, 'Finish retry'),
        h('button', { id: 'filter-branches', onClick: () => setQuery('missing') }, 'Filter branches'),
        h('button', { id: 'restore-branches', onClick: () => setQuery('') }, 'Restore branches'),
        h('button', { id: 'finish-original-a', onClick: () => originalA?.resolve() }, 'Finish original branch'),
        h('output', { id: 'tree-load-events', hidden: true }));
    }

    const root = ReactDOM.createRoot(document.getElementById('app'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, widget);
  assert.equal(actual, version);
}

// Records one independent mount and checks for unexpected browser diagnostics.
async function capture(browser, scripts, widget, scenario) {
  const page = await browser.newPage({ viewport, locale, timezoneId: timeZone });
  page.setDefaultTimeout(8_000);
  const diagnostics = [];
  page.on('pageerror', error => diagnostics.push(error.message));
  page.on('console', message => {
    if (['warning', 'error'].includes(message.type())) diagnostics.push(message.text());
  });

  try {
    await mount(page, scripts, widget);
    const steps = await observeTreeLoadOwner(page, scenario);
    assert.deepEqual(diagnostics, [], widget + '/' + scenario);
    return { widget, scenario, steps };
  }
  finally {
    await page.close();
  }
}

// Writes each observed callback frame on a single line.
function formatSample({ widget, scenario, steps }) {
  const frames = steps.map(step => '        ' + JSON.stringify(step));
  return `    {\n      "widget": "${widget}", "scenario": "${scenario}",\n      "steps": [\n${frames.join(',\n')}\n      ]\n    }`;
}

const output = process.argv[2];
assert.ok(output, 'Pass the output path');
const [react, reactDOM, antd] = archives.map(loadScript);
const dayjs = readFileSync('node_modules/dayjs/dayjs.min.js', 'utf8');
assert.equal(digest(dayjs), dayjsPin.sha256);
const scripts = [react, reactDOM, dayjs, antd];
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
  args: process.platform === 'linux' ? ['--enable-gpu', '--use-angle=vulkan'] : ['--enable-gpu']
});

try {
  const runs = [];
  for (let run = 0; run < 2; run++) {
    const samples = [];
    for (const { widget, scenario } of treeLoadCases) {
      samples.push(await capture(browser, scripts, widget, scenario));
    }
    runs.push(samples);
  }
  assert.deepEqual(runs[0], runs[1]);
  const reference = { version, revision, rcTree: '1.4.0', rcTreeSelect: '1.16.1', archives,
    dayjs: dayjsPin, locale, timeZone, viewport, browser: browser.version(), repeat: runs.length };
  const header = JSON.stringify(reference, null, 2).replaceAll('\n', '\n  ');
  const samples = runs[0].map(formatSample).join(',\n');
  writeFileSync(output, `{\n  "reference": ${header},\n  "samples": [\n${samples}\n  ]\n}\n`);
}
finally {
  await browser.close();
}
