// Measures source option producer results and selection using the pinned React build.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { runInContext } from 'node:vm';
import { chromium } from '@playwright/test';
import {
  antDesignReactReference, createAntDesignReactServerContext, loadAntDesignReactScripts
} from './ant-design-react-source.mjs';
import {
  observeOptionProducer, optionProducerFields, optionProducerOptions, optionProducerPhases,
  optionProducerProfiles, optionProducerViewport
} from '../select/select-option-producer-driver.ts';

/** Mounts one public component with a stable producer and raw owner options. */
async function mount(page, scripts, profile) {
  await page.setContent('<main id="mount"></main>');
  for (const content of scripts) {
    await page.addScriptTag({ content });
  }

  const version = await page.evaluate(({ profile, options, fieldNames, phases }) => {
    const { React, ReactDOM, antd } = window;
    const h = React.createElement;
    const { ConfigProvider, Select, AutoComplete } = antd;
    const Widget = profile.family === 'select' ? Select : AutoComplete;
    const theme = { token: { motion: false } };
    const marker = h('b', { key: 'glyph', 'data-produced-option': 'glyph' }, '+');
    const records = new Map(options.flatMap(group => group.entries.map(entry => [entry.code, entry])));
    let phase = 'rich';

    /** Renders the complete row payload from the current flattened item. */
    function optionRender(item, info) {
      if (phase === 'zero') return 0;
      if (phase === 'false') return false;
      if (phase === 'null') return null;
      if (phase === 'array') return [];
      if (phase === 'blank') return undefined;
      const ownership = records.get(item.value) === item.data ? 'owner' : 'copy';
      return [marker, [' ', item.value, ':', item.label, ':', info.index, ':', item.data.detail,
        ':', ownership, ':', 0]];
    }

    /** Filters by the original caption so renderer output cannot change matching. */
    function filterOption(input, option) {
      return option.caption.toLowerCase().includes(input.toLowerCase());
    }

    /** Steps through return values while the actual widget owns search and selection. */
    function Fixture() {
      const [index, setIndex] = React.useState(0);
      const [events, setEvents] = React.useState([]);
      phase = phases[index];

      return h('section', { style: { padding: 150 }, 'data-option-producer-phase': phase },
        h('button', { type: 'button', onClick: () => setIndex(index + 1) }, 'Advance option renderer'),
        h(ConfigProvider, { theme }, h(Widget, {
          'aria-label': 'Computed option', options, fieldNames, style: { width: 280 },
          virtual: profile.virtual, listHeight: 144, listItemHeight: 32,
          showSearch: { filterOption }, optionRender: phase === 'default' ? undefined : optionRender,
          onSelect: (value, option) => setEvents(current => [...current, [value, option.caption]])
        })),
        h('output', { id: 'option-producer-events', hidden: true }, JSON.stringify(events)));
    }

    const root = ReactDOM.createRoot(document.getElementById('mount'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, { profile, options: optionProducerOptions(), fieldNames: optionProducerFields,
    phases: optionProducerPhases });
  assert.equal(version, antDesignReactReference.version);
}

/** Captures one case and verifies its diagnostics before releasing the browser page. */
async function capture(browser, scripts, profile) {
  const { locale, timeZone } = antDesignReactReference;
  const page = await browser.newPage({
    viewport: optionProducerViewport, locale, timezoneId: timeZone, reducedMotion: 'reduce'
  });
  page.setDefaultTimeout(7000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (['error', 'warning'].includes(message.type())) errors.push(message.text());
  });

  try {
    await mount(page, scripts, profile);
    const observed = await observeOptionProducer(page, profile);
    assert.deepEqual(errors, [], profile.id);
    return { profile: profile.id, ...observed };
  }
  finally {
    await page.close();
  }
}

/** Records source SSR for both visibility props before a browser option row exists. */
function captureServer() {
  return runInContext(`(() => {
    const h = React.createElement;
    return ['Select', 'AutoComplete'].flatMap(family => [false, true].map(open => {
      const calls = [];
      const optionRender = (option, info) => { calls.push([option.value, info.index]); return 0; };
      const body = ReactDOMServer.renderToString(h(antd[family], {
        open, options: [{ value: 'one', label: 'First' }], optionRender
      }));
      return { family, open, calls, popup: body.includes('ant-select-item-option-content') };
    }));
  })()`, createAntDesignReactServerContext());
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
    for (const profile of optionProducerProfiles) {
      cases.push(await capture(browser, scripts, profile));
    }
    runs.push(cases);
  }

  assert.deepEqual(runs[0], runs[1]);
  const reference = { ...antDesignReactReference, browser: browser.version(),
    viewport: optionProducerViewport, repeat: runs.length };
  const header = JSON.stringify(reference, null, 2).replaceAll('\n', '\n  ');
  const cases = runs[0].map(entry => '    ' + JSON.stringify(entry)).join(',\n');
  writeFileSync(output, '{\n  "reference": ' + header + ',\n  "server": '
    + JSON.stringify(captureServer()) + ',\n  "cases": [\n' + cases + '\n  ]\n}\n');
}
finally {
  await browser.close();
}
