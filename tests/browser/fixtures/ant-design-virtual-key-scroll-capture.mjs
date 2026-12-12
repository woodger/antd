// Records the scroll position after changing owner data during a public key or index request.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  observeVirtualKeyScroll, virtualKeyScrollHeight, virtualKeyScrollOffset, virtualKeyScrollProfiles,
  virtualKeyScrollRows, virtualKeyScrollStart, virtualKeyScrollTarget
} from '../virtual-key-scroll-driver.ts';

const viewport = { width: 1060, height: 760 };
const { version, locale, timeZone } = antDesignReactReference;

/** Mounts the requested component with either live or already committed changes. */
function mount({ profile, ready, initial, updated, start, target, offset, height }) {
  const { createElement: h, useRef, useState } = React;

  /** Uses the actual ref and updates the same records as the Svelte owner. */
  function Fixture() {
    const [rows, setRows] = useState(ready ? updated : initial);
    const ref = useRef(null);
    const reorderPending = useRef(false);
    const { component, change } = profile;

    /** Moves the target when it first enters the virtual viewport. */
    function onMounted(element) {
      if (reorderPending.current && element?.dataset.virtualProbeKey === String(target.key)) {
        reorderPending.current = false;
        setRows(updated);
      }
    }

    /** Tags the rendered row so the driver can measure it inside the viewport. */
    function marker(row) {
      return h('span', { 'data-virtual-probe-key': row.key, ref: onMounted }, row.title);
    }

    /** Runs the scroll request before the owner update reaches the DOM. */
    function request() {
      reorderPending.current = !ready && change === 'reorder';
      ref.current.scrollTo({ ...target, align: component === 'table' ? 'start' : 'top', offset });
      if (!ready && change !== 'reorder') {
        setRows(updated);
      }
    }

    let control;
    if (component === 'table') {
      control = h(antd.Table, {
        ref, dataSource: rows, rowKey: 'key', virtual: true, pagination: false,
        scroll: { x: 520, y: height }, columns: [{ key: 'title', dataIndex: 'title', title: 'Record' }]
      });
    }
    else if (component === 'tree') {
      control = h(antd.Tree, { ref, treeData: rows, height, titleRender: marker });
    }
    else {
      control = h(antd.Select, {
        ref, open: true, options: rows, listHeight: height, style: { width: 240 },
        optionRender: option => marker(option.data)
      });
    }

    return h(antd.ConfigProvider, { theme: { token: { motion: false } } },
      h('button', { onClick: () => ref.current.scrollTo({ top: start }) }, 'Set initial position'),
      h('button', { onClick: request }, 'Request scroll and update'),
      control);
  }

  const root = ReactDOM.createRoot(document.getElementById('root'));
  ReactDOM.flushSync(() => root.render(h(Fixture)));
  return antd.version;
}

/** Measures one independent page and captures the actual runtime diagnostics. */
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
    for (const script of scripts) await page.addScriptTag({ content: script });
    const actualVersion = await page.evaluate(mount, {
      profile, ready, initial: virtualKeyScrollRows(profile), updated: virtualKeyScrollRows(profile, true),
      start: virtualKeyScrollStart, target: virtualKeyScrollTarget(profile), offset: virtualKeyScrollOffset,
      height: virtualKeyScrollHeight
    });
    assert.equal(actualVersion, version);
    const trace = await observeVirtualKeyScroll(page, profile);
    assert.deepEqual(errors, [], profile.id);
    return trace;
  }
  finally {
    await page.close();
  }
}

/** Captures the live outcome and the public key request with its data already present. */
async function capture(browser, scripts) {
  const cases = {};
  for (const profile of virtualKeyScrollProfiles) {
    const live = await capturePage(browser, scripts, profile, false);
    const ready = profile.change !== 'remove' && profile.index === undefined
      ? await capturePage(browser, scripts, profile, true) : undefined;
    cases[profile.id] = { live, ready };
  }
  return cases;
}

const [output] = process.argv.slice(2);
assert.ok(output, 'Pass the virtual scroll capture output path');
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
