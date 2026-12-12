// Measures the container and lifetime of the published Upload error tooltip.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';

const viewport = { width: 900, height: 560 };
const profiles = ['default', 'provider', 'item-render'];

/** Mounts the same controlled file row through public Upload and ConfigProvider props. */
async function mount(page, scripts, profile) {
  await page.setContent(`<!doctype html><div id="global-error-portal" data-calls="0"></div>
    <button id="update">Update error</button><button id="ready">Mark ready</button>
    <button id="restore">Restore error</button><button id="unmount">Unmount upload</button>
    <main id="mount" style="margin:144px 0 0 48px;width:320px"></main>`);
  for (const content of scripts) {
    await page.addScriptTag({ content });
  }

  const version = await page.evaluate(profile => {
    const { React, ReactDOM, antd } = window;
    const root = ReactDOM.createRoot(document.getElementById('mount'));
    const portal = document.getElementById('global-error-portal');
    const file = { uid: 'error', name: 'report.txt', status: 'error', response: 'Upload refused' };

    /** Provides a distinct target and records calls from any override of the row-local portal. */
    function getGlobalPopupContainer() {
      portal.dataset.calls = String(Number(portal.dataset.calls) + 1);
      return portal;
    }

    /** Reuses the Upload owner while the same file changes its metadata or status. */
    function render() {
      const props = {
        fileList: [{ ...file }],
        listType: profile === 'provider' ? 'picture-card' : 'text'
      };
      if (profile === 'item-render') {
        props.itemRender = origin => React.createElement('div', { 'data-error-wrapper': '' }, origin);
      }
      ReactDOM.flushSync(() => root.render(React.createElement(antd.ConfigProvider, {
        getPopupContainer: profile === 'default' ? undefined : getGlobalPopupContainer,
        theme: { token: { motion: false } }
      }, React.createElement(antd.Upload, props, React.createElement('button', null, 'Upload')))));
    }

    document.getElementById('update').addEventListener('click', () => {
      file.response = 'Upload limit reached';
      render();
    });
    document.getElementById('ready').addEventListener('click', () => {
      file.status = 'done';
      render();
    });
    document.getElementById('restore').addEventListener('click', () => {
      file.status = 'error';
      render();
    });
    document.getElementById('unmount').addEventListener('click', () => root.unmount());
    render();
    return antd.version;
  }, profile);
  assert.equal(version, antDesignReactReference.version);
}

/** Reads the open tooltip's real parent and its placement relative to the row. */
function readTooltip(page) {
  return page.evaluate(() => {
    const popup = document.querySelector('.ant-tooltip:not(.ant-tooltip-hidden)');
    const row = document.querySelector('.ant-upload-list-item');
    const parent = popup?.parentElement;
    return {
      parent: parent?.matches('[data-error-wrapper]') ? 'item-render'
        : parent?.matches('.ant-upload-list-item-container') ? 'row'
        : parent?.id === 'global-error-portal' ? 'provider' : null,
      placement: [...(popup?.classList ?? [])].find(name =>
        name.startsWith('ant-tooltip-placement-'))?.slice('ant-tooltip-placement-'.length) ?? null,
      above: Boolean(popup && row
        && popup.getBoundingClientRect().bottom <= row.getBoundingClientRect().top),
      message: popup?.querySelector('.ant-tooltip-container')?.innerText ?? null,
      providerCalls: Number(document.getElementById('global-error-portal').dataset.calls)
    };
  });
}

/** Captures a live message update and disposal of a tooltip whose file no longer has an error. */
async function measure(browser, scripts, profile) {
  const page = await browser.newPage({ viewport, locale: 'en-US' });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    await mount(page, scripts, profile);
    const row = page.locator('.ant-upload-list-item');
    const tooltip = page.locator('.ant-tooltip');
    await row.hover();
    await tooltip.waitFor({ state: 'visible' });
    await page.locator('.ant-tooltip-placement-top').waitFor({ state: 'visible' });
    const open = await readTooltip(page);
    const rowNode = await row.elementHandle();
    const popupNode = await tooltip.elementHandle();

    await page.locator('#update').dispatchEvent('click');
    const updated = await readTooltip(page);
    const sameRow = await row.evaluate((node, previous) => node === previous, rowNode);
    const samePopup = await tooltip.evaluate((node, previous) => node === previous, popupNode);

    await page.locator('#ready').dispatchEvent('click');
    await tooltip.waitFor({ state: 'detached' });
    const ready = await readTooltip(page);
    await page.locator('#restore').click();
    await row.hover();
    await page.locator('.ant-tooltip-placement-top').waitFor({ state: 'visible' });
    const reopened = await readTooltip(page);

    await page.locator('#unmount').dispatchEvent('click');
    await tooltip.waitFor({ state: 'detached' });
    await row.waitFor({ state: 'detached' });
    const unmounted = await readTooltip(page);
    assert.deepEqual(errors, []);
    return { profile, open, updated, sameRow, samePopup, ready, reopened, unmounted };
  }
  finally {
    await page.close();
  }
}

/** Measures each container in a fresh document so providers and caches stay independent. */
async function capture(browser, scripts) {
  const cases = [];
  for (const profile of profiles) cases.push(await measure(browser, scripts, profile));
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
