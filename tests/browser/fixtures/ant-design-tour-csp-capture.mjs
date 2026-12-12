// Measures the published Tour's scroll lock with ordinary and nonce-only stylesheets.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import cspReference from './ant-design-config-provider-csp-reference.json' with { type: 'json' };
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';

const { nonces } = cspReference;
const viewport = { width: 900, height: 520 };
const portals = ['default', 'body', 'custom', 'inline'];

/** Mounts a controlled Tour with a scrollable body and optional enforced element policy. */
async function mount(page, scripts, portal, strict) {
  const policy = strict ? '<meta http-equiv="Content-Security-Policy" content="style-src-elem '
    + nonces.map(nonce => `'nonce-${nonce}'`).join(' ') + `; style-src-attr 'unsafe-inline'">` : '';
  await page.setContent(`<!doctype html><head>${policy}</head><body style="min-height:1800px">
    <button id="open">Open Tour</button><button id="close">Close Tour</button>
    <button id="rotate">Change nonce</button><button id="target">Target</button>
    <div id="custom" style="position:relative"></div><div id="mount"></div></body>`);
  await page.evaluate(() => {
    window.elementViolations = 0;
    document.addEventListener('securitypolicyviolation', event => {
      if (event.effectiveDirective === 'style-src-elem' && event.blockedURI === 'inline') {
        window.elementViolations++;
      }
    });
  });
  for (const content of scripts) {
    await page.addScriptTag({ content });
  }

  const version = await page.evaluate(({ portal, nonces }) => {
    const { React, ReactDOM, antd } = window;
    const target = document.getElementById('target');
    const container = document.getElementById('custom');
    const root = ReactDOM.createRoot(document.getElementById('mount'));
    const getPopupContainer = portal === 'inline' ? false : portal === 'body' ? () => document.body
      : portal === 'custom' ? () => container : undefined;
    const steps = [{ title: 'CSP Tour', target }];
    let open = false;
    let nonce = nonces[0];

    /** Updates the same owner so nonce rotation keeps the Tour open. */
    function render() {
      ReactDOM.flushSync(() => root.render(React.createElement(antd.ConfigProvider, {
        csp: { nonce }, theme: { token: { motion: false } }
      }, React.createElement(antd.Tour, { open, steps, getPopupContainer }))));
    }

    document.getElementById('open').addEventListener('click', () => {
      open = true;
      render();
    });
    document.getElementById('close').addEventListener('click', () => {
      open = false;
      render();
    });
    document.getElementById('rotate').addEventListener('click', () => {
      nonce = nonces[1];
      render();
    });
    render();
    return antd.version;
  }, { portal, nonces });
  assert.equal(version, antDesignReactReference.version);
}

/** Reads effective CSS and the inline rules that attempt to lock the document. */
async function readLock(page) {
  await page.evaluate(async () => {
    for (let frame = 0; frame < 4; frame++) {
      await new Promise(resolve => requestAnimationFrame(resolve));
    }
  });
  return page.evaluate(() => {
    const locks = [...document.head.querySelectorAll('style')].filter(style =>
      /^html body\s*\{\s*overflow-y:\s*hidden/.test(style.textContent.trimStart()));
    return {
      overflowY: getComputedStyle(document.body).overflowY,
      locks: locks.map(style => ({
        nonce: style.nonce || null,
        applied: Boolean(style.sheet?.cssRules.length)
      })),
      violations: window.elementViolations
    };
  });
}

/** Records a mount, update, and close with diagnostics grouped by their CSP directive. */
async function measure(browser, scripts, portal, strict) {
  const page = await browser.newPage({ viewport, locale: 'en-US' });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    await mount(page, scripts, portal, strict);
    const before = await readLock(page);
    await page.locator('#open').click();
    await page.locator('.ant-tour').waitFor({ state: 'visible' });
    const open = await readLock(page);
    await page.locator('#rotate').evaluate(button => button.click());
    const rotated = await readLock(page);
    await page.locator('#close').evaluate(button => button.click());
    await page.locator('.ant-tour').waitFor({ state: 'hidden' });
    const closed = await readLock(page);
    assert.deepEqual(errors, []);
    return { before, open, rotated, closed };
  }
  finally {
    await page.close();
  }
}

/** Separates the portal defaults from the policy violation observed in the source. */
async function capture(browser, scripts) {
  const normal = {};
  for (const portal of portals) {
    normal[portal] = await measure(browser, scripts, portal, false);
  }
  const strict = await measure(browser, scripts, 'default', true);
  return { normal, strict };
}

const output = process.argv[2];
assert.ok(output, 'Pass the reference output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const data = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), data);
  const reference = { ...antDesignReactReference, viewport, browser: browser.version(), repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, ...data }, null, 2) + '\n');
}
finally {
  await browser.close();
}
