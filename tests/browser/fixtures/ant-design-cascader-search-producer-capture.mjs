// Measures the pinned search producer in the real React popup and records its callback boundary.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { runInContext } from 'node:vm';
import { chromium } from '@playwright/test';
import {
  antDesignReactReference, createAntDesignReactServerContext, loadAntDesignReactScripts
} from './ant-design-react-source.mjs';
import {
  observeSearchProducer, searchProducerFields, searchProducerModes, searchProducerOptions,
  searchProducerPrefix, searchProducerViewport
} from '../cascader/cascader-search-producer-driver.ts';

/** Opens one Cascader with the original callback signatures and mapped option fields. */
async function mount(page, scripts, mode) {
  await page.setContent('<div id="mount"></div>');
  for (const content of scripts) {
    await page.addScriptTag({ content });
  }

  const version = await page.evaluate(({ mode, options, fieldNames, prefixCls }) => {
    const { React, ReactDOM, antd } = window;
    const h = React.createElement;
    const { Cascader, ConfigProvider } = antd;
    const glyph = h('strong', { 'data-search-result': '', key: 'glyph' }, 'Match');
    const traversal = [];
    const theme = { token: { motion: false } };
    const showSearch = {
      searchValue: 'a', limit: 1,
      // The limit can stop traversal before the remaining matches when sort is absent.
      filter(_query, path) {
        traversal.push(['filter', path.at(-1).code]);
        return true;
      },
      // Capture the exact prefix, mapped fields, and original path node handed to render.
      render(query, path, prefix, fields) {
        const leaf = path.at(-1);
        traversal.push(['render', query, leaf.code, prefix, fields.key, path[0] === options[0]]);
        if (mode === 'numeric') return 0;
        if (mode === 'blank') return 'Rendered ' + leaf.name;
        return ['Rendered ', [glyph, ' ', 0]];
      },
      sort: mode === 'numeric' ? undefined : (first, second) => {
        traversal.push(['sort']);
        return String(second.at(-1).code).localeCompare(String(first.at(-1).code));
      }
    };

    /** Reads the prepared labels through the source's projected search option. */
    function optionRender(option) {
      return mode === 'blank' ? undefined : ['Row ', option.code, ' ', option.name];
    }

    /** Writes callback snapshots while React retains the same Cascader instance. */
    function Fixture() {
      const [callbacks, snapshot] = React.useState([]);
      const [selected, update] = React.useState([]);
      return h('section', { style: { padding: 90 } },
        h('button', { type: 'button', onClick: () => snapshot(traversal.slice()) }, 'Read search callbacks'),
        h(ConfigProvider, { theme }, h(Cascader, {
          'aria-label': 'Search producer', style: { width: 280 },
          options, fieldNames, prefixCls, open: true, showSearch,
          optionRender: mode === 'numeric' ? undefined : optionRender,
          onChange: (path, nodes) => update(previous => [...previous, [
            path, nodes[0] === options[0], options[0].branches.includes(nodes[1])
          ]])
        })),
        h('output', { id: 'search-traversal', hidden: true }, JSON.stringify(callbacks)),
        h('output', { id: 'search-selection', hidden: true }, JSON.stringify(selected)));
    }

    const root = ReactDOM.createRoot(document.getElementById('mount'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, { mode, options: searchProducerOptions(), fieldNames: searchProducerFields, prefixCls: searchProducerPrefix });
  assert.equal(version, antDesignReactReference.version);
}

/** Measures the source result and requires a clean browser log. */
async function capture(browser, scripts, mode) {
  const { locale, timeZone } = antDesignReactReference;
  const page = await browser.newPage({
    viewport: searchProducerViewport, locale, timezoneId: timeZone, reducedMotion: 'reduce'
  });
  page.setDefaultTimeout(7000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (['error', 'warning'].includes(message.type())) errors.push(message.text());
  });

  try {
    await mount(page, scripts, mode);
    const result = await observeSearchProducer(page);
    assert.deepEqual(errors, [], mode);
    return { mode, ...result };
  }
  finally {
    await page.close();
  }
}

/** Records producer calls with a nonempty controlled query and no server popup rows. */
function captureServer() {
  return runInContext(`(() => {
    const options = ${JSON.stringify(searchProducerOptions())};
    const fieldNames = ${JSON.stringify(searchProducerFields)};
    const prefixCls = ${JSON.stringify(searchProducerPrefix)};
    return [false, true].map(sorted => {
      const calls = [];
      const showSearch = {
        searchValue: 'a', limit: 1,
        filter(query, path) {
          calls.push(['filter', path.at(-1).code]);
          return true;
        },
        render(query, path, prefix, fields) {
          calls.push(['render', query, path.at(-1).code, prefix, fields, path[0] === options[0]]);
          return 0;
        },
        sort: sorted ? (first, second) => {
          calls.push(['sort']);
          return String(second.at(-1).code).localeCompare(String(first.at(-1).code));
        } : undefined
      };
      const body = ReactDOMServer.renderToString(React.createElement(antd.Cascader, {
        options, fieldNames, prefixCls, showSearch, open: false
      }));
      return { sorted, calls, row: body.includes(prefixCls + '-menu-item-content') };
    });
  })()`, createAntDesignReactServerContext());
}

const output = process.argv[2];
assert.ok(output, 'Pass an output path');
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
  args: process.platform === 'linux' ? ['--enable-gpu', '--use-angle=vulkan'] : ['--enable-gpu']
});
const scripts = loadAntDesignReactScripts();

try {
  const runs = [];
  for (let index = 0; index < 2; index++) {
    const cases = [];
    for (const mode of searchProducerModes) {
      cases.push(await capture(browser, scripts, mode));
    }
    runs.push(cases);
  }

  assert.deepEqual(runs[0], runs[1]);
  const reference = { ...antDesignReactReference, browser: browser.version(),
    viewport: searchProducerViewport, repeat: runs.length };
  const header = JSON.stringify(reference, null, 2).replaceAll('\n', '\n  ');
  const cases = runs[0].map(entry => '    ' + JSON.stringify(entry)).join(',\n');
  writeFileSync(output, '{\n  "reference": ' + header + ',\n  "server": '
    + JSON.stringify(captureServer()) + ',\n  "cases": [\n' + cases + '\n  ]\n}\n');
}
finally {
  await browser.close();
}
