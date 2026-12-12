// Records nested label and action content with real interactions in the published Transfer.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  observeTransferRichContent, transferRichContentProfiles, transferRichContentRecords,
  transferRichContentViewport
} from '../transfer/transfer-rich-content-driver.ts';

/** Mounts the published component with the same authored content and controlled target keys. */
async function mount(page, scripts, profile) {
  await page.setContent('<main id="mount"></main>');
  for (const content of scripts) {
    await page.addScriptTag({ content });
  }

  const version = await page.evaluate(({ profile, records }) => {
    const { React, ReactDOM, antd } = window;
    const h = React.createElement;
    const theme = { token: { motion: false } };

    /** Distinguishes authored nodes, preserving their order when surrounded by scalar content. */
    function mark(tag, key, text) {
      return h(tag, { key, 'data-transfer-content-part': key }, text);
    }

    /** Returns the selected and filtered counts with a nested fragment. */
    function selectionLabel({ selectedCount, totalCount }) {
      return ['Checked ', [selectedCount, mark('strong', 'count-divider', ' / '), totalCount, false]];
    }

    /** Revises only the content props and accepts Transfer's target and selection events. */
    function App() {
      const [changed, setChanged] = React.useState(false);
      const [targetKeys, setTargets] = React.useState(['t']);
      const [events, setEvents] = React.useState([]);

      /** Uses the configured native event to append one entry to the ledger. */
      function record(event) {
        setEvents(previous => [...previous, event]);
      }

      const extra = h('button', { key: 'extra', type: 'button', 'data-transfer-content-part': 'extra',
        onClick: () => record(['extra']) }, 'Inspect selection');
      const titles = [
        [profile.localeTitles ? 'Locale ' : 'Local ',
          [mark('strong', 'source-title', changed ? 'updated' : 'queue'), null, false, 0]],
        [0, [' ', mark('em', 'target-title', changed ? 'received' : 'destination'), true]]
      ];
      const move = ['Move ', [mark('strong', 'move', changed ? 'matching ' : 'selected '), false, 0]];
      const revert = profile.labelFallbacks ? [] : ['Return ', [mark('em', 'return', 'selected '), 0]];
      const more = [' ', [extra, null, 0]];
      const actions = profile.oneWay ? [move, more, [' ', [mark('small', 'tail', 'Tail'), true]]]
        : [move, revert, more];
      const selectAllLabels = profile.labelFallbacks
        ? changed ? [[], () => null] : [false, 0]
        : [selectionLabel, ['Destination ', [mark('em', 'target-count', 'size '), false, 0]]];

      const transfer = h(antd.Transfer, {
        dataSource: records,
        render: item => item.title,
        targetKeys,
        titles: profile.localeTitles ? undefined : titles,
        locale: { titles: profile.localeTitles ? titles : ['Ignored', 'Ignored'],
          itemUnit: 'record', itemsUnit: 'records' },
        selectAllLabels,
        actions,
        showSearch: { placeholder: 'Find records' },
        oneWay: profile.oneWay,
        onSearch: (direction, text) => record(['search', direction, text]),
        onSelectChange: (left, right) => record(['selection', left, right]),
        onChange: (keys, direction, moved) => {
          setTargets(keys);
          record(['move', direction, moved, keys]);
        }
      });
      return h('section', { id: 'transfer-content' },
        h('button', { type: 'button', id: 'transfer-content-revise',
          onClick: () => setChanged(true) }, 'Revise'),
        h(antd.ConfigProvider, { theme, direction: profile.direction }, transfer),
        h('output', { id: 'transfer-content-events' }, JSON.stringify(events)));
    }

    const root = ReactDOM.createRoot(document.querySelector('#mount'));
    ReactDOM.flushSync(() => root.render(h(App)));
    return antd.version;
  }, { profile, records: transferRichContentRecords });
  assert.equal(version, antDesignReactReference.version);
}

/** Captures one owner in a clean page and checks all browser diagnostics. */
async function capture(browser, scripts, profile) {
  const { locale, timeZone } = antDesignReactReference;
  const page = await browser.newPage({ viewport: transferRichContentViewport, locale, timezoneId: timeZone });
  page.setDefaultTimeout(6_000);
  const diagnostics = [];
  page.on('pageerror', error => diagnostics.push(error.message));
  page.on('console', message => {
    if (['error', 'warning'].includes(message.type())) diagnostics.push(message.text());
  });
  try {
    await mount(page, scripts, profile);
    const result = await observeTransferRichContent(page);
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
    for (const profile of transferRichContentProfiles) {
      cases.push(await capture(browser, scripts, profile));
    }
    runs.push(cases);
  }

  assert.deepEqual(runs[0], runs[1]);
  const reference = { ...antDesignReactReference, browser: browser.version(),
    viewport: transferRichContentViewport, repeat: runs.length };
  const header = JSON.stringify(reference, null, 2).replaceAll('\n', '\n  ');
  const cases = runs[0].map(sample => '    ' + JSON.stringify(sample)).join(',\n');
  writeFileSync(output, `{\n  "reference": ${header},\n  "cases": [\n${cases}\n  ]\n}\n`);
}
finally {
  await browser.close();
}
