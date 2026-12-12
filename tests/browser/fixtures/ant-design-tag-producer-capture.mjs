// Replays tag render callbacks against Ant Design React's pinned distribution.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { runInContext } from 'node:vm';
import { chromium } from '@playwright/test';
import {
  antDesignReactReference, createAntDesignReactServerContext, loadAntDesignReactScripts
} from './ant-design-react-source.mjs';
import {
  observeTagProducer, tagProducerFamilies, tagProducerMetadata, tagProducerOptions,
  tagProducerProfiles, tagProducerViewport
} from '../select/tag-producer-driver.ts';

/** Mounts the public widget with the same option data and tag content as the package fixture. */
async function mount(page, scripts, family, profile) {
  await page.setContent('<div id="mount"></div>');
  for (const content of scripts) await page.addScriptTag({ content });

  const version = await page.evaluate(({ family, profile, records }) => {
    const { React, ReactDOM, antd } = window;
    const h = React.createElement;
    const Component = { select: antd.Select, cascader: antd.Cascader, 'tree-select': antd.TreeSelect }[family];
    const theme = { token: { motion: false } };
    const rich = h('em', { 'data-rich-tag-label': '', key: 'label' }, 'Authored');
    const options = records.map((option, index) => {
      if (index !== 0) return option;
      if (profile === 'disabled') return { ...option, label: 0, disabled: true };
      if (profile === 'rich' && family === 'select') return { ...option, label: ['Label ', rich] };
      return option;
    });
    const treeData = options.map(({ value, label, disabled }) => ({ value, title: label, disabled }));
    const data = family === 'select' ? { options, mode: profile === 'rich' ? 'tags' : 'multiple' }
      : family === 'cascader' ? { options, multiple: true }
      : { treeData, multiple: profile === 'rich' ? undefined : true, treeCheckable: profile === 'rich', virtual: false };
    if (profile === 'rich' && family === 'cascader') {
      data.displayRender = labels => labels[0] === 'Alpha' ? ['Path ', rich, ' ', 0] : labels[0];
    }
    if (profile === 'rich' && family === 'tree-select') {
      data.treeTitleRender = node => node.value === 'a' ? ['Tree ', rich, ' ', 0] : node.title;
    }
    const initial = family === 'cascader' ? [['a'], ['b'], ['c']] : ['a', 'b', 'c'];
    const reports = [];

    /** Keeps the controlled selection and its event ledger in the owner. */
    function Fixture() {
      const [value, setValue] = React.useState(initial);
      const [events, setEvents] = React.useState([]);
      const [snapshot, setSnapshot] = React.useState([]);

      /** Supplies authored tag content while recording the raw callback values. */
      function tagRender(info) {
        const label = info.label;
        const markup = typeof label === 'function' || typeof label === 'object' && label !== null;
        reports.push({
          keys: Object.keys(info),
          role: info.isMaxTag ? 'summary' : 'item',
          label: markup ? null : label ?? null,
          labelKind: markup ? 'markup' : label === null ? 'null' : typeof label,
          value: info.value ?? null, index: info.index ?? null,
          disabled: info.disabled ?? null, closable: info.closable, onClose: typeof info.onClose === 'function'
        });
        if (profile === 'blank') return info.isMaxTag ? false : undefined;
        if (info.isMaxTag) {
          return [h('b', { 'data-produced-tag': 'summary', key: 'summary' }, 'More '), [label]];
        }
        return [h('button', {
          key: 'remove', type: 'button', 'aria-label': 'Remove selected tag', 'data-produced-tag': 'item',
          disabled: !info.closable,
          onMouseDown: event => {
            event.preventDefault();
            event.stopPropagation();
          },
          onClick: info.onClose
        }, 'Remove '), [label]];
      }

      return h('section', { style: { padding: 80 } },
        h('button', { type: 'button', onClick: () => setSnapshot(reports.slice(-12)) }, 'Read tag arguments'),
        h(antd.ConfigProvider, { theme }, h(Component, {
          ...data, value, maxTagCount: 1, maxTagTextLength: 2, style: { width: 300 },
          'aria-label': 'Tag producer', classNames: { root: 'tag-producer-control' },
          maxTagPlaceholder: profile === 'rich' ? () => h('i', { 'data-rich-tag-label': '' }, 'Omitted paths') : 0,
          tagRender,
          onChange: next => {
            setEvents(previous => [...previous, ['change', next]]);
            setValue(next);
          },
          onDeselect: family === 'cascader' ? undefined
            : next => setEvents(previous => [...previous, ['deselect', next]])
        })),
        h('output', { id: 'tag-producer-arguments', hidden: true }, JSON.stringify(snapshot)),
        h('output', { id: 'tag-producer-events', hidden: true }, JSON.stringify(events)));
    }

    const root = ReactDOM.createRoot(document.getElementById('mount'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, { family, profile, records: tagProducerOptions });
  assert.equal(version, antDesignReactReference.version);
}

/** Captures one interactive React case and checks for runtime diagnostics. */
async function capture(browser, scripts, family, profile) {
  const { locale, timeZone } = antDesignReactReference;
  const page = await browser.newPage({ viewport: tagProducerViewport, locale, timezoneId: timeZone,
    reducedMotion: 'reduce' });
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (['error', 'warning'].includes(message.type())) errors.push(message.text());
  });
  try {
    await mount(page, scripts, family, profile);
    const observed = await observeTagProducer(page, profile);
    assert.deepEqual(errors, [], family + '/' + profile);
    return { family, profile, ...observed };
  }
  finally {
    await page.close();
  }
}

/** Records actual tag callback order in server rendering, including the ignored combobox prop. */
function captureServer() {
  const context = createAntDesignReactServerContext();
  return runInContext(`(() => {
    const shape = ${tagProducerMetadata.toString()};
    const h = React.createElement;
    const options = ${JSON.stringify(tagProducerOptions)};
    const treeData = options.map(({ value, label }) => ({ value, title: label }));
    return ['Select','Cascader','TreeSelect','AutoComplete'].flatMap(name => [1, undefined].map(maxTagCount => {
      const calls = [];
      const data = name === 'Select' ? { mode: 'multiple', options, defaultValue: ['a','b','c'] }
        : name === 'Cascader' ? { multiple: true, options, defaultValue: [['a'],['b'],['c']] }
        : name === 'TreeSelect' ? { multiple: true, treeData, defaultValue: ['a','b','c'] }
        : { options, defaultValue: 'a' };
      const body = ReactDOMServer.renderToString(h(antd[name], {
        ...data, maxTagCount, maxTagTextLength: 2, maxTagPlaceholder: maxTagCount === 1 ? 0 : undefined,
        tagRender(info) {
          calls.push(shape(info));
          return h('b', { 'data-produced-ssr': info.isMaxTag ? 'summary' : info.value });
        }
      }));
      const mounted = Array.from(body.matchAll(/data-produced-ssr="([^"]+)"/g), entry => entry[1]);
      return { name, maxTagCount: maxTagCount ?? null, calls, mounted };
    }));
  })()`, context);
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
    for (const family of tagProducerFamilies) {
      for (const profile of tagProducerProfiles) cases.push(await capture(browser, scripts, family, profile));
    }
    runs.push(cases);
  }

  assert.deepEqual(runs[0], runs[1]);
  const server = JSON.stringify(captureServer());
  assert.equal(JSON.stringify(captureServer()), server);
  const reference = { ...antDesignReactReference, browser: browser.version(),
    viewport: tagProducerViewport, repeat: runs.length };
  const header = JSON.stringify(reference, null, 2).replaceAll('\n', '\n  ');
  const cases = runs[0].map(entry => '    ' + JSON.stringify(entry)).join(',\n');
  writeFileSync(output, '{\n  "reference": ' + header + ',\n  "server": '
    + server + ',\n  "cases": [\n' + cases + '\n  ]\n}\n');
}
finally {
  await browser.close();
}
