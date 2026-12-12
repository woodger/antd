// Measures the suffix producer from the published TreeSelect in Chromium and without a DOM.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { runInContext } from 'node:vm';
import { chromium } from '@playwright/test';
import {
  antDesignReactReference, createAntDesignReactServerContext, loadAntDesignReactScripts
} from './ant-design-react-source.mjs';
import { readTreeSelectSuffixProducer } from '../tree-select/tree-select-suffix-producer-driver.ts';

const viewport = { width: 880, height: 600 };
const profiles = [
  'undefined', 'null', 'false', 'zero', 'empty', 'true', 'empty-array', 'rich',
  'initial-open', 'disabled-open', 'multiple-omitted', 'custom-root', 'feedback', 'live'
];

/** Installs the same public examples in the browser and the DOM-free renderer. */
function installFixture() {
  const { React, antd } = globalThis;
  const h = React.createElement;
  const data = [{ value: 'a', title: 'Alpha' }, { value: 'b', title: 'Beta' }];
  let info = null;
  const events = [];
  globalThis.readSuffixReport = () => ({ info, events: [...events] });
  globalThis.resetSuffixReport = () => {
    info = null;
    events.length = 0;
  };

  /** Measures each defined property, including the own properties whose values are undefined. */
  function record(fields) {
    info = Object.entries(fields).map(([name, value]) => [name, value === undefined ? 'undefined' : value]);
  }

  /** Builds a real affix child so pointer and focus can cross its rendering boundary. */
  function live(fields) {
    if (!fields.open) return h('i', { 'data-suffix-art': 'closed' }, 'Ready');
    return [h('button', { key: 'action', type: 'button', 'data-suffix-art': 'open',
      'aria-label': 'Suffix action' }, 'Action:'), fields.searchValue];
  }

  /** Leaves fallback and Form feedback resolution to TreeSelect. */
  function result(profile, stage, fields) {
    record(fields);
    if (stage === 'hide') return undefined;
    switch (profile) {
      case 'undefined': return undefined;
      case 'null':
      case 'feedback': return null;
      case 'false': return false;
      case 'zero': return 0;
      case 'empty': return '';
      case 'true': return true;
      case 'empty-array': return [];
      case 'initial-open': return fields.open ? 'Open suffix' : undefined;
      case 'rich': return ['before ', [false, 0, h('i', { key: 'icon', 'data-suffix-art': 'nested' }, 'Icon')], ' end'];
      case 'live': return live(fields);
      default: return 'State';
    }
  }

  globalThis.makeSuffixProbe = (profile, stage = '') => {
    const custom = profile === 'custom-root';
    const defaultOpen = profile.endsWith('-open') || custom;
    const disabled = profile === 'disabled-open';
    const showSearch = profile === 'live' ? { filterTreeNode: false }
      : profile === 'initial-open' ? true : disabled ? false : undefined;
    const field = h(antd.TreeSelect, {
      className: 'suffix-producer-probe', style: { width: 320 }, treeData: data, showSearch,
      defaultOpen, disabled, multiple: profile === 'multiple-omitted',
      loading: profile === 'rich' ? true : disabled ? false : undefined,
      suffix: stage === 'fallback' ? null : fields => result(profile, stage, fields),
      suffixIcon: 'Fallback', classNames: { suffix: 'probe-suffix-class' },
      components: custom ? { root: h('button', { type: 'button', 'data-suffix-custom': '' }, 'Custom root') }
        : undefined,
      onOpenChange: next => events.push(['open', next])
    });
    const content = profile === 'feedback'
      ? h(antd.Form, null, h(antd.Form.Item, { validateStatus: 'error', hasFeedback: true }, field)) : field;
    return h(antd.ConfigProvider, { theme: { token: { motion: false } } }, content);
  };
}

/** Updates the same mounted source field through native owner actions. */
async function mount(page, scripts, profile) {
  await page.setContent(`<!doctype html><body style="padding:64px"><main id="mount"></main>
    <button id="hide">Hide suffix</button><button id="restore">Restore suffix</button>
    <button id="fallback">Use fallback</button><button id="outside">Outside</button></body>`);
  for (const content of scripts) await page.addScriptTag({ content });
  await page.evaluate(installFixture);
  const version = await page.evaluate(profile => {
    const { ReactDOM, antd } = globalThis;
    const root = ReactDOM.createRoot(document.getElementById('mount'));
    const show = stage => ReactDOM.flushSync(() => root.render(makeSuffixProbe(profile, stage)));
    document.getElementById('hide').onclick = () => show('hide');
    document.getElementById('restore').onclick = () => show('');
    document.getElementById('fallback').onclick = () => {
      resetSuffixReport();
      show('fallback');
    };
    show('');
    return antd.version;
  }, profile);
  assert.equal(version, antDesignReactReference.version);
  if (profile === 'custom-root' || profile === 'initial-open') {
    await page.waitForFunction(() => readSuffixReport().info.some(([name, value]) => name === 'open' && value));
  }
}

/** Reads both the producer argument and the actual field and affix. */
async function read(page) {
  const surface = await page.evaluate(readTreeSelectSuffixProducer);
  return { surface, ...await page.evaluate(() => readSuffixReport()) };
}

/** Replays input and pointer actions while inspecting the same editor. */
async function measureLive(page) {
  const editor = page.getByRole('combobox');
  const initial = await editor.elementHandle();
  await page.locator('[data-suffix-art="closed"]').click();
  const action = page.getByRole('button', { name: 'Suffix action' });
  await action.waitFor();
  const pressed = await read(page);

  await editor.fill('Be');
  await page.locator('.ant-select-suffix').filter({ hasText: /^Action:Be$/ }).waitFor();
  const queried = await read(page);

  await action.focus();
  const nestedFocus = await read(page);
  await editor.focus();
  await page.locator('#hide').dispatchEvent('click');
  await page.locator('.ant-select-suffix').waitFor({ state: 'detached' });
  const hidden = await read(page);

  await page.locator('#restore').dispatchEvent('click');
  await action.waitFor();
  const restored = await read(page);
  const sameEditor = await editor.evaluate((node, previous) => node === previous, initial);

  await editor.press('Escape');
  await page.waitForFunction(() => {
    const state = readSuffixReport().info;
    return state.some(([name, value]) => name === 'open' && value === false)
      && state.some(([name, value]) => name === 'searchValue' && value === '');
  });
  const escaped = await read(page);
  await page.locator('#outside').focus();
  const blurred = await read(page);
  return { pressed, queried, nestedFocus, hidden, restored, escaped, blurred, sameEditor };
}

/** Keeps the producer and Form fallback distinct after the owner releases the prop. */
async function measureFallback(page) {
  await page.locator('#fallback').dispatchEvent('click');
  await page.locator('.ant-select-suffix .ant-form-item-feedback-icon').waitFor();
  return read(page);
}

/** Measures independent browser owners and DOM-free source renders for each profile. */
async function capture(browser, scripts) {
  const server = createAntDesignReactServerContext();
  runInContext(`(${installFixture})()`, server);
  const cases = [];
  for (const profile of profiles) {
    const value = JSON.stringify(profile);
    const html = runInContext(`resetSuffixReport(); ReactDOMServer.renderToString(makeSuffixProbe(${value}))`, server);
    const report = JSON.parse(runInContext('JSON.stringify(readSuffixReport())', server));
    const { locale, timeZone } = antDesignReactReference;
    const page = await browser.newPage({ viewport, locale, timezoneId: timeZone });
    page.setDefaultTimeout(6000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    try {
      await page.setContent(html);
      const ssr = { surface: await page.evaluate(readTreeSelectSuffixProducer), ...report };
      await mount(page, scripts, profile);
      const initial = await read(page);
      assert.ok(initial.info, profile);
      const live = profile === 'live' ? await measureLive(page) : undefined;
      const fallback = profile === 'feedback' ? await measureFallback(page) : undefined;
      assert.deepEqual(errors, []);
      cases.push({ profile, ssr, initial, live, fallback });
    }
    finally {
      await page.close();
    }
  }
  return cases;
}

const output = process.argv[2];
assert.ok(output, 'Pass the reference output path');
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
