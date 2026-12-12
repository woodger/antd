// Records the published Tag family with composed children, icons and group labels.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  observeTagRichContent, tagRichContentProfiles, tagRichViewport
} from '../tag/tag-rich-content-driver.ts';

/** Mounts the official tags with owner updates and a cancelable close action. */
async function mount(page, scripts, profile) {
  await page.setContent('<main id="mount"></main>');
  for (const content of scripts) {
    await page.addScriptTag({ content });
  }

  const version = await page.evaluate(profile => {
    const { React, ReactDOM, antd } = window;
    const h = React.createElement;
    const { Tag, ConfigProvider } = antd;
    const theme = { token: { motion: false } };
    const classNames = { content: 'tag-rich-content-slot' };

    /** Marks actual authored elements so text coercion alone cannot satisfy the capture. */
    function part(tag, key, text) {
      return h(tag, { key, 'data-tag-content-part': key }, text);
    }

    /** Accepts controlled selections and keeps the initial Tag visible after a veto. */
    function App() {
      const [changed, setChanged] = React.useState(false);
      const [checked, setChecked] = React.useState(false);
      const [groupValue, setGroupValue] = React.useState([1]);
      const [events, setEvents] = React.useState([]);

      /** Appends one callback entry in the order it ran. */
      function record(event) {
        setEvents(current => [...current, event]);
      }

      const queue = { value: 'a', label: ['Filter ',
        [part('em', 'group-label', changed ? 'revised' : 'queue'), false, 0]] };
      const number = { value: 1, label: [0, [' records', true]] };
      const closeGraphic = ['×', [part('em', 'close', changed ? 'now' : 'later'), null, false, 0]];
      const tagContext = profile.contextClose ? { closeIcon: closeGraphic } : undefined;
      const closable = { 'aria-label': 'Remove composed tag',
        ...(profile.contextClose ? {} : { closeIcon: closeGraphic }) };

      const primary = h(Tag, {
        id: 'tag-rich-primary', classNames, closable,
        icon: ['#', [part('i', 'tag-icon', changed ? 'done' : 'pending'), true, 0]],
        onClick: () => record(['click']),
        onClose: event => {
          record(['close', changed]);
          if (!changed) {
            event.preventDefault();
          }
        }
      }, ['Build ', [part('strong', 'tag-label', changed ? 'complete' : 'ready'), null, false, 0]]);
      const checkable = h(Tag.CheckableTag, {
        id: 'tag-rich-checkable', checked,
        icon: profile.contextClose ? 0 : ['!', [part('i', 'check-icon', 'star'), 0]],
        onChange: next => {
          setChecked(next);
          record(['checked', next]);
        }
      }, ['Task ', [part('strong', 'check-label', changed ? 'saved' : 'watch'), false, 0]]);
      const group = h(Tag.CheckableTagGroup, {
        id: 'tag-rich-group', multiple: true, value: groupValue,
        options: changed ? [number, queue] : [queue, number],
        onChange: next => {
          setGroupValue(next);
          record(['group', next]);
        }
      });
      const edges = h('div', null,
        h(Tag, { 'data-tag-edge': 'zero', classNames, icon: 0 }, 0),
        h(Tag, { 'data-tag-edge': 'empty-icon', classNames, icon: [] }, 'Empty icon'),
        h(Tag, { 'data-tag-edge': 'empty-close', classNames, closeIcon: [] }, 'Empty close'),
        h(Tag, { 'data-tag-edge': 'icon-only', classNames, icon: '+' }));

      return h('section', { id: 'tag-rich-fixture' },
        h('button', { type: 'button', id: 'tag-rich-update', onClick: () => setChanged(true) },
          'Update tag content'),
        h(ConfigProvider, { theme, direction: profile.direction },
          h(ConfigProvider, { tag: tagContext }, primary), checkable, group, edges),
        h('output', { id: 'tag-rich-events' }, JSON.stringify(events)));
    }

    const root = ReactDOM.createRoot(document.querySelector('#mount'));
    ReactDOM.flushSync(() => root.render(h(App)));
    return antd.version;
  }, profile);
  assert.equal(version, antDesignReactReference.version);
}

/** Runs one profile in a clean page and rejects warnings from the fixture or components. */
async function capture(browser, scripts, profile) {
  const { locale, timeZone } = antDesignReactReference;
  const page = await browser.newPage({ viewport: tagRichViewport, locale, timezoneId: timeZone });
  page.setDefaultTimeout(6_000);
  const diagnostics = [];
  page.on('pageerror', error => diagnostics.push(error.message));
  page.on('console', message => {
    if (['warning', 'error'].includes(message.type())) diagnostics.push(message.text());
  });
  try {
    await mount(page, scripts, profile);
    const result = await observeTagRichContent(page);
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
    for (const profile of tagRichContentProfiles) {
      cases.push(await capture(browser, scripts, profile));
    }
    runs.push(cases);
  }

  assert.deepEqual(runs[0], runs[1]);
  const reference = { ...antDesignReactReference, browser: browser.version(),
    viewport: tagRichViewport, repeat: runs.length };
  const header = JSON.stringify(reference, null, 2).replaceAll('\n', '\n  ');
  const cases = runs[0].map(sample => '    ' + JSON.stringify(sample)).join(',\n');
  writeFileSync(output, `{\n  "reference": ${header},\n  "cases": [\n${cases}\n  ]\n}\n`);
}
finally {
  await browser.close();
}
