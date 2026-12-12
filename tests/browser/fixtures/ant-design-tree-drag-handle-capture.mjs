// Captures the published Tree handle's content and availability during a native drag.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  observeTreeDragHandles, treeDragHandlePhases, treeDragHandleProfiles, treeDragHandleRows,
  treeDragHandleValues, treeDragHandleViewport
} from '../tree/tree-drag-handle-driver.ts';

/** Mounts the official widget with a live draggable configuration and stable records. */
async function mount(page, scripts, profile) {
  await page.setContent('<main id="mount"></main>');
  for (const content of scripts) {
    await page.addScriptTag({ content });
  }

  const version = await page.evaluate(({ profile, phases, rows, values }) => {
    const { React, ReactDOM, antd } = window;
    const { ConfigProvider, Tree } = antd;
    const Widget = profile.id === 'tree' ? Tree : Tree.DirectoryTree;
    const h = React.createElement;
    const theme = { token: { motion: false } };

    /** Reads the predicate from the row data received by rc-tree. */
    function movable(row) {
      return row.movable;
    }

    /** Changes option forms without changing the draggable rows or native callbacks. */
    function App() {
      const [index, setIndex] = React.useState(0);
      const [events, setEvents] = React.useState([]);
      const phase = phases[index];

      /** Supplies the raw React values for each public configuration. */
      function dragging() {
        switch (phase) {
          case 'default':
            return true;
          case 'predicate':
            return movable;
          case 'markup': {
            const grip = h('em', { key: 'grip', 'data-drag-handle-part': 'grip' }, 'Grip');
            const action = h('button', { key: 'action', type: 'button', 'data-drag-handle-part': 'action',
              onKeyDown: event => event.stopPropagation() }, 'Grip action');
            return { nodeDraggable: movable, icon: ['·', [grip, 0, false, null], action] };
          }
          case 'off':
            return false;
          default:
            return { nodeDraggable: movable, icon: values[phase] };
        }
      }

      /** Records only the drag boundary events, regardless of intervening mouse moves. */
      function record(event) {
        setEvents(current => [...current, event]);
      }

      return h('section', { id: 'tree-drag-handle', 'data-phase': phase },
        h('button', { type: 'button', onClick: () => setIndex(index + 1) }, 'Next drag handle'),
        h('input', { 'aria-label': 'Drag handle draft' }),
        h(ConfigProvider, { theme, direction: profile.direction, iconPrefixCls: 'grip-icon' },
          h('div', { style: { width: 420 } },
            h(Widget, {
              treeData: rows, draggable: dragging(), prefixCls: profile.prefix,
              blockNode: true, virtual: false, expandAction: false, defaultSelectedKeys: ['source'],
              onDragStart: info => {
                const native = info.event.nativeEvent instanceof DragEvent;
                record('start:' + info.node.key + ':' + native);
              },
              onDrop: info => record('drop:' + info.dragNode.key + ':' + info.node.key + ':' + info.dropToGap),
              onDragEnd: info => record('end:' + info.node.key)
            }))),
        h('output', { id: 'tree-drag-handle-events' }, JSON.stringify(events)));
    }

    const root = ReactDOM.createRoot(document.querySelector('#mount'));
    ReactDOM.flushSync(() => root.render(h(App)));
    return antd.version;
  }, { profile, phases: treeDragHandlePhases, rows: treeDragHandleRows, values: treeDragHandleValues });
  assert.equal(version, antDesignReactReference.version);
}

/** Replays one layout on a fresh page and checks the renderer diagnostics. */
async function capture(browser, scripts, profile) {
  const { locale, timeZone } = antDesignReactReference;
  const page = await browser.newPage({ viewport: treeDragHandleViewport, locale, timezoneId: timeZone });
  page.setDefaultTimeout(6_000);
  const diagnostics = [];
  page.on('pageerror', error => diagnostics.push(error.message));
  page.on('console', message => {
    if (['error', 'warning'].includes(message.type())) diagnostics.push(message.text());
  });
  try {
    await mount(page, scripts, profile);
    const observed = await observeTreeDragHandles(page, profile);
    assert.deepEqual(diagnostics, [], profile.id);
    return { profile: profile.id, ...observed };
  }
  finally {
    await page.close();
  }
}

const output = process.argv[2];
assert.ok(output, 'Pass the output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
  args: process.platform === 'linux' ? ['--enable-gpu', '--use-angle=vulkan'] : ['--enable-gpu']
});
try {
  const runs = [];
  for (let repeat = 0; repeat < 2; repeat++) {
    const cases = [];
    for (const profile of treeDragHandleProfiles) {
      cases.push(await capture(browser, scripts, profile));
    }
    runs.push(cases);
  }

  assert.deepEqual(runs[0], runs[1]);
  const reference = { ...antDesignReactReference, browser: browser.version(),
    viewport: treeDragHandleViewport, repeat: runs.length };
  const header = JSON.stringify(reference, null, 2).replaceAll('\n', '\n  ');
  const cases = runs[0].map(entry => '    ' + JSON.stringify(entry)).join(',\n');
  writeFileSync(output, '{\n  "reference": ' + header + ',\n  "cases": [\n' + cases + '\n  ]\n}\n');
}
finally {
  await browser.close();
}
