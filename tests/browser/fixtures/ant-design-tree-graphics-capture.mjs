// Captures node and switcher graphics in the published Ant Design Tree components.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  observeTreeGraphics, treeGraphicPhases, treeGraphicProfiles, treeGraphicValues, treeGraphicViewport
} from '../tree/tree-graphics-driver.ts';

/** Mounts a lazy branch and other nodes whose graphics can be changed in place. */
async function mount(page, scripts, profile) {
  await page.setContent('<main id="mount"></main>');
  for (const content of scripts) {
    await page.addScriptTag({ content });
  }

  const version = await page.evaluate(({ profile, phases, values }) => {
    const { React, ReactDOM, antd } = window;
    const { ConfigProvider, Tree } = antd;
    const Widget = profile.id === 'directory' ? Tree.DirectoryTree : Tree;
    const h = React.createElement;

    /** Identifies the authored elements independently of the standard SVG glyphs. */
    function mark(tag, name, text) {
      return h(tag, { key: name, 'data-tree-graphic': name }, text);
    }

    const rowMark = mark('i', 'row', 'I');
    const branchMark = mark('em', 'branch', 'B');
    const leafMark = mark('em', 'leaf', 'L');
    const ownMark = mark('strong', 'own', 'O');
    const waitMark = mark('em', 'loading', 'wait');

    /** Supplies the raw React children and callback returns for each phase. */
    function graphics(phase) {
      switch (phase) {
        case 'composed':
          return {
            showIcon: true,
            icon: ['(', [rowMark, 0, false], ')'],
            switcherIcon: ['[', [branchMark, 0], ']'],
            showLine: { showLeafIcon: ['{', [leafMark, 0], '}'] },
            own: ['[', [ownMark, 0], ']'],
            ownIcon: ['{', [ownMark, 0], '}']
          };
        case 'computed':
          return {
            showIcon: true,
            icon: node => [node.caption, [false, 0]],
            switcherIcon: node => node.eventKey === 'pending' ? undefined : [node.caption, 0],
            showLine: { showLeafIcon: node => node.isLeaf && [node.caption, 0] },
            own: node => node.isLeaf ? null : false,
            ownIcon: () => false
          };
        case 'pending':
          return { showIcon: true, showLine: true, switcherLoadingIcon: [0, [branchMark]] };
        case 'pending-leaf':
          return { showIcon: false, showLine: true, switcherLoadingIcon: waitMark };
        case 'pending-own':
          return { showIcon: true, showLine: true, switcherLoadingIcon: waitMark, pending: [ownMark, 0] };
        case 'defaults':
          return { showIcon: true, showLine: true };
        default: {
          const value = values[phase];
          return {
            showIcon: true, icon: value, switcherIcon: value, own: value, ownIcon: value,
            showLine: phase === 'null' ? false : { showLeafIcon: phase === 'false' ? true : value }
          };
        }
      }
    }

    /** Keeps the controlled branch and loader stable through changes to the graphics. */
    function App() {
      const [index, setIndex] = React.useState(0);
      const [expandedKeys, setExpandedKeys] = React.useState(['root']);
      const [events, setEvents] = React.useState([]);
      const [request] = React.useState(() => Promise.withResolvers());
      const phase = phases[index];
      const { own, ownIcon, pending, ...choices } = graphics(phase);
      const treeData = [
        { key: 'root', title: 'Root', caption: 'R', isLeaf: false, children: [
          { key: 'leaf', title: 'Leaf', caption: 'L', isLeaf: true },
          { key: 'own-leaf', title: 'Own leaf', caption: 'O', isLeaf: true, switcherIcon: own }
        ] },
        { key: 'pending', title: 'Pending branch', caption: 'P', isLeaf: phase === 'pending-leaf',
          switcherIcon: pending },
        { key: 'own', title: 'Own branch', caption: 'B', isLeaf: false, switcherIcon: own,
          icon: ownIcon, children: [{ key: 'nested', title: 'Nested', isLeaf: true }] }
      ];

      /** Records the visible event sequence in the owner. */
      function record(event) {
        setEvents(current => [...current, event]);
      }
      /** Advances the owner and resolves the lazy branch at the final step. */
      function advance() {
        setIndex(index + 1);
        if (phases[index + 1] === 'defaults') {
          request.resolve();
        }
      }

      return h('section', { id: 'tree-graphics', 'data-phase': phase },
        h('button', { type: 'button', onClick: advance }, 'Next tree graphics'),
        h('input', { 'aria-label': 'Tree graphics draft' }),
        h(ConfigProvider, { direction: profile.direction, theme: { token: { motion: false } } },
          h(Widget, {
            ...choices, prefixCls: profile.prefix, treeData, expandedKeys,
            defaultSelectedKeys: ['root'], expandAction: false, virtual: false,
            loadData: node => {
              record('load:' + node.key);
              return request.promise;
            },
            onLoad: keys => record('settled:' + keys.join(',')),
            onExpand: (keys, info) => {
              setExpandedKeys(keys);
              record('expand:' + info.node.key + ':' + info.expanded);
            }
          })),
        h('output', { id: 'tree-graphics-events' }, JSON.stringify(events)));
    }

    const root = ReactDOM.createRoot(document.querySelector('#mount'));
    ReactDOM.flushSync(() => root.render(h(App)));
    return antd.version;
  }, { profile, phases: treeGraphicPhases, values: treeGraphicValues });
  assert.equal(version, antDesignReactReference.version);
}

/** Replays the public behavior and collects any renderer diagnostics. */
async function capture(browser, scripts, profile) {
  const { locale, timeZone } = antDesignReactReference;
  const page = await browser.newPage({ viewport: treeGraphicViewport, locale, timezoneId: timeZone });
  page.setDefaultTimeout(6_000);
  const diagnostics = [];
  page.on('pageerror', error => diagnostics.push(error.message));
  page.on('console', message => {
    if (['warning', 'error'].includes(message.type())) diagnostics.push(message.text());
  });
  try {
    await mount(page, scripts, profile);
    const result = await observeTreeGraphics(page, profile);
    assert.deepEqual(diagnostics, [], profile.id);
    return { profile: profile.id, ...result };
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
    for (const profile of treeGraphicProfiles) {
      cases.push(await capture(browser, scripts, profile));
    }
    runs.push(cases);
  }

  assert.deepEqual(runs[0], runs[1]);
  const reference = { ...antDesignReactReference, browser: browser.version(),
    viewport: treeGraphicViewport, repeat: runs.length };
  const header = JSON.stringify(reference, null, 2).replaceAll('\n', '\n  ');
  const cases = runs[0].map(entry => '    ' + JSON.stringify(entry)).join(',\n');
  writeFileSync(output, '{\n  "reference": ' + header + ',\n  "cases": [\n' + cases + '\n  ]\n}\n');
}
finally {
  await browser.close();
}
