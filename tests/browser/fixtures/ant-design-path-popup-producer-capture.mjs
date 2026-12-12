// Records the popup renderer and row lifecycle on the pinned Ant Design React packages.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { runInContext } from 'node:vm';
import { chromium } from '@playwright/test';
import {
  antDesignReactReference, createAntDesignReactServerContext, loadAntDesignReactScripts
} from './ant-design-react-source.mjs';
import { contentOptions, contentTree } from '../popup/choice-popup-content-driver.ts';
import {
  observePathPopupProducer, pathPopupFamilies, pathPopupPhases, pathPopupViewport
} from '../popup/path-popup-producer-driver.ts';

/** Supplies real render callbacks with markup, native controls, and scalar results. */
async function mount(page, scripts, family) {
  await page.setContent('<div id="mount"></div>');
  for (const content of scripts) {
    await page.addScriptTag({ content });
  }

  const version = await page.evaluate(({ family, phases, options, treeData }) => {
    const { React, ReactDOM, antd } = window;
    const h = React.createElement;
    const { ConfigProvider } = antd;
    const Widget = family === 'cascader' ? antd.Cascader : antd.TreeSelect;
    const data = family === 'cascader' ? { options } : { treeData, virtual: false };
    const theme = { token: { motion: false } };
    const calls = [];

    /** Moves through the authored renderer outputs while preserving the selector. */
    function Fixture() {
      const [index, setIndex] = React.useState(0);
      const [selection, addSelection] = React.useState([]);
      const [snapshot, recordCalls] = React.useState([]);
      const phase = phases[index];

      /** Builds the next popup value from the original menu and phase. */
      function popupRender(menu) {
        calls.push(phase);
        switch (phase) {
          case 'wrap':
            return [h('b', { 'data-produced-header': '', key: 'header' }, 'Extra'),
              [h('div', { key: 'body' }, menu,
                h('input', { 'aria-label': 'Popup draft', defaultValue: 'Seed' })), 0]];
          case 'zero': return 0;
          case 'false': return false;
          case 'null': return null;
          case 'empty-array': return [];
          case 'origin': return menu;
          case 'replace': return 'Replacement';
          default: return undefined;
        }
      }

      return h('section', { 'data-path-popup-phase': phase, style: { padding: 80, width: 250 } },
        h('button', { type: 'button', onClick: () => setIndex(index + 1) }, 'Advance popup renderer'),
        h('button', { type: 'button', onClick: () => recordCalls(calls.slice()) }, 'Read popup renderer calls'),
        h('button', { type: 'button' }, 'Outside popup'),
        h(ConfigProvider, { theme }, h(Widget, {
          ...data, showSearch: true, 'aria-label': 'Path popup producer', transitionName: '',
          placeholder: 'Choose a path', style: { width: 250 },
          classNames: { root: 'path-producer-control', popup: { root: 'path-producer-popup' } },
          popupRender: phase === 'default' ? undefined : popupRender,
          onChange: value => addSelection(previous => [...previous, value])
        })),
        h('output', { id: 'path-popup-producer-calls', hidden: true }, JSON.stringify(snapshot)),
        h('output', { id: 'path-popup-producer-selection', hidden: true }, JSON.stringify(selection)));
    }

    const root = ReactDOM.createRoot(document.getElementById('mount'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, { family, phases: pathPopupPhases, options: contentOptions, treeData: contentTree });
  assert.equal(version, antDesignReactReference.version);
}

/** Exercises a single component through its normal native events. */
async function capture(browser, scripts, family) {
  const { locale, timeZone } = antDesignReactReference;
  const page = await browser.newPage({
    viewport: pathPopupViewport, locale, timezoneId: timeZone, reducedMotion: 'reduce'
  });
  page.setDefaultTimeout(8500);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (['error', 'warning'].includes(message.type())) errors.push(message.text());
  });

  try {
    await mount(page, scripts, family);
    const observed = await observePathPopupProducer(page);
    assert.deepEqual(errors, [], family);
    return { family, ...observed };
  }
  finally {
    await page.close();
  }
}

/** Records invocation and DOM separately during rendering without a document. */
function captureServer() {
  return runInContext(`(() => ['Cascader', 'TreeSelect'].flatMap(component => [false, true].map(open => {
    const calls = [];
    const props = { open,
      popupRender(menu) { calls.push(React.isValidElement(menu)); return 'Produced on server'; }
    };
    if (component === 'Cascader') props.options = [{ value: 'a', label: 'Alpha' }];
    else props.treeData = [{ value: 'a', title: 'Alpha' }];
    const body = ReactDOMServer.renderToString(React.createElement(antd[component], props));
    return { component, open, calls, bodyContainsResult: body.includes('Produced on server') };
  })))()`, createAntDesignReactServerContext());
}

const output = process.argv[2];
assert.ok(output, 'Pass an output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
  args: process.platform === 'linux' ? ['--enable-gpu', '--use-angle=vulkan'] : ['--enable-gpu']
});
try {
  const runs = [];
  for (let attempt = 0; attempt < 2; attempt++) {
    const cases = [];
    for (const family of pathPopupFamilies) {
      cases.push(await capture(browser, scripts, family));
    }
    runs.push(cases);
  }

  assert.deepEqual(runs[0], runs[1]);
  const reference = { ...antDesignReactReference, browser: browser.version(),
    viewport: pathPopupViewport, repeat: runs.length };
  const header = JSON.stringify(reference, null, 2).replaceAll('\n', '\n  ');
  const cases = runs[0].map(entry => '    ' + JSON.stringify(entry)).join(',\n');
  writeFileSync(output, '{\n  "reference": ' + header + ',\n  "server": '
    + JSON.stringify(captureServer()) + ',\n  "cases": [\n' + cases + '\n  ]\n}\n');
}
finally {
  await browser.close();
}
