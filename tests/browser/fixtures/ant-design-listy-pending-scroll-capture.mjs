// Records Listy key requests before and after owner updates on the official React bundle.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  listyPendingRows, listyPendingProfiles, listyPendingOffset, listyPendingStart, listyPendingHeight,
  listyPendingHeaderHeights, listyPendingStyles, listyPendingTheme, observeListyPendingScroll
} from '../listy/listy-pending-scroll-driver.ts';

const { version, locale, timeZone } = antDesignReactReference;
const viewport = { width: 900, height: 690 };

/** Mounts the same profile with an optional data update before the first key lookup. */
function mount({
  profile,
  ready,
  initialRows,
  updatedRows,
  offset,
  start,
  height,
  headerHeights,
  styles,
  theme
}) {
  const { createElement: h, useRef, useState } = React;

  /** Renders the public Listy and updates its items from the owner. */
  function Fixture() {
    const [items, setItems] = useState(ready ? updatedRows : initialRows);
    const ref = useRef(null);
    const reorderPending = useRef(false);

    /** Triggers a second data layout after the target enters the rendered window. */
    function mountedRow(element) {
      if (reorderPending.current && element?.dataset.probeRow === profile.key) {
        reorderPending.current = false;
        setItems(updatedRows);
      }
    }

    /** Selects the target before applying the owner update in the same event. */
    function requestPosition() {
      if (!ready && profile.id === 'reorder') {
        reorderPending.current = true;
      }
      else if (profile.id === 'latest') {
        ref.current.scrollTo({ key: 'row-62', align: 'bottom' });
      }

      const target = profile.header ? { groupKey: profile.key } : { key: profile.key };
      ref.current.scrollTo({ ...target, align: 'top', offset });
      if (!ready && profile.id !== 'reorder' && profile.id !== 'latest') {
        setItems(updatedRows);
      }
    }

    const group = {
      key: item => item.group,
      title: key => h('div', {
        'data-probe-group': key, style: { height: headerHeights[key] }
      }, 'Group ' + key)
    };
    return h(antd.ConfigProvider, { theme },
      h(antd.Listy, {
        rootClassName: 'listy-pending-scroll', items, rowKey: 'key', height, virtual: true,
        sticky: profile.grouped, group: profile.grouped ? group : undefined, styles, ref,
        itemRender: item => h('div', { 'data-probe-row': item.key, ref: mountedRow }, item.key)
      }),
      h('button', { onClick: () => ref.current.scrollTo({ groupKey: 'A', align: 'top' }) },
        'Measure group A'),
      h('button', { onClick: () => ref.current.scrollTo({ groupKey: 'B', align: 'top' }) },
        'Measure group B'),
      h('button', { onClick: () => ref.current.scrollTo({ groupKey: 'C', align: 'top' }) },
        'Measure group C'),
      h('button', { onClick: () => ref.current.scrollTo(start) }, 'Set initial position'),
      h('button', { onClick: requestPosition }, 'Request Listy position'));
  }

  const root = ReactDOM.createRoot(document.getElementById('root'));
  ReactDOM.flushSync(() => root.render(h(Fixture)));
  return antd.version;
}

/** Measures one request against the verified published bundle. */
async function capturePage(browser, scripts, profile, ready) {
  const page = await browser.newPage({ viewport, locale, timezoneId: timeZone });
  page.setDefaultTimeout(8_000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (['warning', 'error'].includes(message.type())) errors.push(message.text());
  });
  try {
    await page.setContent('<!doctype html><div id="root"></div>');
    for (const content of scripts) await page.addScriptTag({ content });
    const actualVersion = await page.evaluate(mount, {
      profile, ready,
      initialRows: listyPendingRows(profile), updatedRows: listyPendingRows(profile, true),
      offset: listyPendingOffset, start: listyPendingStart, height: listyPendingHeight,
      headerHeights: listyPendingHeaderHeights, styles: listyPendingStyles, theme: listyPendingTheme
    });
    assert.equal(actualVersion, version);
    const trace = await observeListyPendingScroll(page, profile);
    assert.deepEqual(errors, [], profile.id);
    return trace;
  }
  finally {
    await page.close();
  }
}

/** Retains both the live update and its counterpart from the already updated list. */
async function capture(browser, scripts) {
  const cases = {};
  for (const profile of listyPendingProfiles) {
    const live = await capturePage(browser, scripts, profile, false);
    const ready = profile.id !== 'remove' && profile.id !== 'latest'
      ? await capturePage(browser, scripts, profile, true) : undefined;
    cases[profile.id] = { live, ready };
  }
  return cases;
}

const [output] = process.argv.slice(2);
assert.ok(output, 'Pass a Listy pending scroll capture output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const cases = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), cases);
  const reference = { ...antDesignReactReference, viewport, browser: browser.version(), repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
