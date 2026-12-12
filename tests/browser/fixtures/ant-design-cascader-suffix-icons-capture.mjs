// Measures the closed and open Cascader affix and its inherited icons in the verified React build.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { runInContext } from 'node:vm';
import { chromium } from '@playwright/test';
import {
  antDesignReactReference, createAntDesignReactServerContext, loadAntDesignReactScripts
} from './ant-design-react-source.mjs';

const viewport = { width: 800, height: 520 };
const profiles = [
  { id: 'inherit' },
  { id: 'search-null', searchIcon: null },
  { id: 'search-false', searchIcon: false },
  { id: 'search-zero', searchIcon: 0 },
  { id: 'suffix-null', suffixIcon: null },
  { id: 'suffix-false', suffixIcon: false },
  { id: 'provider-null', provider: { suffixIcon: null, searchIcon: null } },
  { id: 'loading-false', loading: true, loadingIcon: false },
  { id: 'loading-null', loading: true, loadingIcon: null }
];
const provider = { suffixIcon: 'Inherited arrow', searchIcon: 'Inherited search',
  loadingIcon: 'Inherited loading' };

/** Installs the same public component in both the DOM-free renderer and the browser. */
function installFixture({ provider }) {
  const { React, antd } = globalThis;
  globalThis.makeCascader = ({ props, icons, searchIcon }) => React.createElement(antd.ConfigProvider, {
    theme: { token: { motion: false } },
    cascader: { ...provider, ...icons }
  }, React.createElement(antd.Cascader, {
    ...props,
    className: 'suffix-probe',
    options: [{ value: 'alpha', label: 'Alpha' }, { value: 'beta', label: 'Beta' }],
    showSearch: { searchIcon }
  }));
}

/** Keeps provider fields and the search config separate from the component's other props. */
function getProfileOptions({ id: _id, provider: icons, searchIcon, ...props }) {
  return { icons, searchIcon, props };
}

/** Records whether the affix exists and trims whitespace around its text. */
function readField() {
  const control = document.querySelector('.suffix-probe');
  const suffix = control.querySelector('.ant-select-suffix');
  const input = control.querySelector('[role="combobox"]');
  return {
    arrow: control.classList.contains('ant-select-show-arrow'),
    suffix: suffix ? suffix.textContent.trim() : null,
    loading: Boolean(suffix?.classList.contains('ant-select-suffix-loading')),
    open: input.getAttribute('aria-expanded') === 'true',
    value: input.value,
    focused: document.activeElement === input
  };
}

/** Mounts a fresh field and changes the search icon while preserving the live owner. */
async function mount(page, scripts, options) {
  await page.setContent(`<!doctype html><main id="mount"></main>
    <button id="suppress">Suppress search icon</button>
    <button id="restore">Restore search icon</button>`);
  for (const script of scripts) await page.addScriptTag({ content: script });
  await page.evaluate(installFixture, { provider });
  const version = await page.evaluate(options => {
    const root = ReactDOM.createRoot(document.getElementById('mount'));

    /** Updates the icon through the same Cascader instance. */
    function show(searchIcon) {
      ReactDOM.flushSync(() => root.render(makeCascader({ ...options, searchIcon })));
    }

    show(options.searchIcon);
    document.getElementById('suppress').onclick = () => show(null);
    document.getElementById('restore').onclick = () => show(options.searchIcon);
    return antd.version;
  }, options);
  assert.equal(version, antDesignReactReference.version);
}

/** Captures both modes and an update to the icon while an editor is focused and has a draft. */
async function captureCase(browser, scripts, profile, html) {
  const page = await browser.newPage({ viewport, locale: 'en-US' });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    await page.setContent(html);
    const ssr = await page.evaluate(readField);
    await mount(page, scripts, getProfileOptions(profile));
    const closed = await page.evaluate(readField);
    const editor = page.getByRole('combobox');
    await editor.click();
    await page.locator('.ant-cascader-dropdown').waitFor({ state: 'visible' });
    const opened = await page.evaluate(readField);
    if (profile.id !== 'inherit') {
      assert.deepEqual(errors, []);
      return { profile, ssr, closed, opened };
    }

    const initial = await editor.elementHandle();
    await editor.fill('Al');
    await page.getByRole('menuitemcheckbox', { name: /^Al/ }).waitFor({ state: 'visible' });
    await page.locator('#suppress').dispatchEvent('click');
    const suppressed = await page.evaluate(readField);
    await page.locator('#restore').dispatchEvent('click');
    const restored = await page.evaluate(readField);
    const sameEditor = await editor.evaluate((node, before) => node === before, initial);
    assert.deepEqual(errors, []);
    return { profile, ssr, closed, opened, live: { suppressed, restored, sameEditor } };
  }
  finally {
    await page.close();
  }
}

/** Renders each scenario in the official server build before capturing its live frames. */
async function capture(browser, scripts) {
  const server = createAntDesignReactServerContext();
  runInContext(`(${installFixture})(${JSON.stringify({ provider })})`, server);
  const cases = [];
  for (const profile of profiles) {
    const options = JSON.stringify(getProfileOptions(profile));
    const html = runInContext(`ReactDOMServer.renderToString(makeCascader(${options}))`, server);
    cases.push(await captureCase(browser, scripts, profile, html));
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
