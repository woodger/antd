// Records Cascader producers through the unmodified Ant Design React distribution.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { runInContext } from 'node:vm';
import { chromium } from '@playwright/test';
import {
  antDesignReactReference, createAntDesignReactServerContext, loadAntDesignReactScripts
} from './ant-design-react-source.mjs';
import {
  cascaderProducerFields, cascaderProducerModes, cascaderProducerOptions, cascaderProducerPhases,
  cascaderProducerViewport, observeCascaderProducer
} from '../cascader/cascader-producers-driver.ts';

/** Mounts the source with option and selected label producers over mapped fields. */
async function mount(page, scripts, mode) {
  await page.setContent('<main id="mount"></main>');
  for (const content of scripts) {
    await page.addScriptTag({ content });
  }

  const version = await page.evaluate(({ mode, options, fields, phases }) => {
    const { React, ReactDOM, antd } = window;
    const h = React.createElement;
    const { Cascader, ConfigProvider } = antd;
    const root = ReactDOM.createRoot(document.getElementById('mount'));
    const rowGlyph = h('b', { 'data-produced-row': '', key: 'glyph' }, '+');
    const selectionGlyph = h('b', { 'data-produced-selection': '', key: 'glyph' }, '*');
    const owners = new Set(options.flatMap(option => [option, ...(option.branches ?? [])]));
    const theme = { token: { motion: false } };

    /** Detects which selected option references come from the owner. */
    function ownership(nodes) {
      return nodes.every(node => node == null || owners.has(node));
    }

    /** Supplies the same authored content shapes for each renderer. */
    function result(phase, rich, text) {
      if (phase === 'rich') return rich;
      if (phase === 'zero') return 0;
      if (phase === 'false') return false;
      if (phase === 'null') return null;
      if (phase === 'array') return [];
      if (phase === 'text') return text;
      return undefined;
    }

    /** Records the unshortened labels that really reach maxTagPlaceholder. */
    function summary(items) {
      const data = items.map(({ label, value }) => {
        const kind = Array.isArray(label) ? 'array' : label === null ? 'null' : typeof label;
        return [value, kind, typeof label === 'string' || typeof label === 'number' ? label : null];
      });
      return h('small', { 'data-producer-summary': '' }, JSON.stringify(data));
    }

    /** Changes renderer identity while keeping authored options and current selection. */
    function Fixture() {
      const [index, setIndex] = React.useState(0);
      const [events, setEvents] = React.useState([]);
      const phase = phases[index];

      const common = {
        options, fieldNames: fields, className: 'producer-control',
        onChange: (value, nodes) => setEvents(previous => [...previous,
          [value, mode === 'multiple' ? nodes.every(ownership) : ownership(nodes)]]),
        optionRender: phase === 'default' ? undefined : option => result(phase,
          [rowGlyph, [' ', option.name, ':', option.rank, ':', option.code, ':', 0]], 'Row ' + option.rank)
      };
      const props = {
        ...common, 'aria-label': 'Producer destination', style: { width: 360 }, showSearch: true,
        defaultValue: mode === 'multiple' ? [[0, 'east'], ['missing'], ['solo']] : [0, 'east'],
        multiple: mode === 'multiple', maxTagCount: 1, maxTagTextLength: 5, maxTagPlaceholder: summary,
        displayRender: phase === 'default' ? undefined : (labels, nodes) => result(phase,
          [selectionGlyph, [' ', labels.join('/'), ':', String(ownership(nodes)), ':', 0]],
          'Chosen ' + labels.join(' / '))
      };

      return h('section', { style: { padding: 90 }, 'data-cascader-producer-phase': phase },
        h('button', { type: 'button', onClick: () => setIndex(index + 1) }, 'Advance Cascader renderer'),
        h(ConfigProvider, { theme }, mode === 'panel' ? h(Cascader.Panel, common) : h(Cascader, props)),
        h('output', { id: 'cascader-producer-events', hidden: true }, JSON.stringify(events)));
    }

    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, { mode, options: cascaderProducerOptions(), fields: cascaderProducerFields, phases: cascaderProducerPhases });
  assert.equal(version, antDesignReactReference.version);
}

/** Captures one public component configuration and checks browser diagnostics. */
async function capture(browser, scripts, mode) {
  const { locale, timeZone } = antDesignReactReference;
  const page = await browser.newPage({
    viewport: cascaderProducerViewport, locale, timezoneId: timeZone, reducedMotion: 'reduce'
  });
  page.setDefaultTimeout(7000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (['error', 'warning'].includes(message.type())) errors.push(message.text());
  });

  try {
    await mount(page, scripts, mode);
    const observed = await observeCascaderProducer(page, mode);
    assert.deepEqual(errors, [], mode);
    return { mode, ...observed };
  }
  finally {
    await page.close();
  }
}

/** Records closed and initially open source SSR, as well as the standalone panel. */
function captureServer() {
  return runInContext(`(() => {
    const h = React.createElement;
    return ['closed', 'open', 'panel', 'missing'].map(mode => {
      const calls = [];
      const options = [{ value: 0, label: 'Zero' }];
      const component = mode === 'panel' ? antd.Cascader.Panel : antd.Cascader;
      const body = ReactDOMServer.renderToString(h(component, {
        options, value: [mode === 'missing' ? 'missing' : 0], open: mode === 'open',
        optionRender: option => { calls.push(['option', option === options[0]]); return 0; },
        displayRender: (labels, nodes) => {
          const option = nodes[0];
          calls.push(['display', labels, option === null ? 'null' : option === options[0]]);
          return 'Computed SSR';
        }
      }));
      return { mode, calls, selection: body.includes('Computed SSR'),
        row: body.includes('ant-cascader-menu-item-content') };
    });
  })()`, createAntDesignReactServerContext());
}

/** Records the renderer calls and mounted tag order for numeric overflow. */
function captureFixedTags() {
  return runInContext(`(() => [0, 1, 1.5, -1, NaN, Infinity].map(limit => {
    const h = React.createElement;
    const calls = [];
    const options = [{ value: 'a', label: 'Alpha' }, { value: 'b', label: 'Beta' },
      { value: 'c', label: 'Gamma' }];
    const body = ReactDOMServer.renderToString(h(antd.Cascader, {
      multiple: true, options, defaultValue: [['a'], ['b'], ['c']], maxTagCount: limit,
      tagRender(info) {
        const key = info.isMaxTag ? 'summary' : info.value;
        calls.push(key);
        return h('b', { 'data-fixed-count-tag': key }, info.label);
      }
    }));
    const mounted = Array.from(body.matchAll(/data-fixed-count-tag="([^"]+)"/g), entry => entry[1]);
    return { limit: String(limit), calls, mounted };
  }))()`, createAntDesignReactServerContext());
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
  for (let repeat = 0; repeat < 2; repeat++) {
    const cases = [];
    for (const mode of cascaderProducerModes) {
      cases.push(await capture(browser, scripts, mode));
    }
    runs.push(cases);
  }

  assert.deepEqual(runs[0], runs[1]);
  const reference = { ...antDesignReactReference, browser: browser.version(),
    viewport: cascaderProducerViewport, repeat: runs.length };
  const header = JSON.stringify(reference, null, 2).replaceAll('\n', '\n  ');
  const cases = runs[0].map(entry => '    ' + JSON.stringify(entry)).join(',\n');
  const fixedTags = captureFixedTags();
  assert.equal(JSON.stringify(captureFixedTags()), JSON.stringify(fixedTags));
  writeFileSync(output, '{\n  "reference": ' + header + ',\n  "server": '
    + JSON.stringify(captureServer()) + ',\n  "fixedTags": ' + JSON.stringify(fixedTags)
    + ',\n  "cases": [\n' + cases + '\n  ]\n}\n');
}
finally {
  await browser.close();
}
