// Records how the pinned image previews revisit unchanged container settings after image updates.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';

const viewport = { width: 1100, height: 760 };

/** Mounts a controlled preview whose source can change independently of its container. */
async function mount(page, scripts, kind, mode) {
  await page.setContent(`<!doctype html><main></main>
    <div id="image-site-one" data-image-site data-image-target></div>
    <div id="image-site-two" data-image-site></div>`);
  for (const content of scripts) await page.addScriptTag({ content });

  const version = await page.evaluate(({ kind, mode }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useMemo, useState } = React;
    const photo = 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%22120%22 height=%2280%22%3E%3C/svg%3E';
    const classNames = { popup: { root: 'image-container-update-viewer' } };
    const theme = { token: { motion: false } };

    /** Finds the current preview destination without changing the getter's identity. */
    function lookup(...args) {
      if (args.length !== 0) throw new Error('Unexpected image container arguments');
      return document.querySelector('[data-image-target]') ?? document.body;
    }

    const getContainer = mode === 'selector' ? '[data-image-target]'
      : mode === 'local' ? lookup : undefined;
    const getPopupContainer = mode === 'provider' ? lookup : undefined;

    /** Updates the active image while retaining the original preview options. */
    function Fixture() {
      const [open, setOpen] = useState(false);
      const [image, setImage] = useState('initial');
      const preview = useMemo(() => ({ open, getContainer, onOpenChange: setOpen }), [open]);
      const src = `${photo}#${image}`;

      return h(antd.ConfigProvider, { theme, getPopupContainer },
        h('button', { id: 'open-viewer', onClick: () => setOpen(true) }, 'Open viewer'),
        h('button', { id: 'same-image', onClick: () => setImage('same-target') }, 'Change photo'),
        h('button', { id: 'move-image', onClick: () => setImage('new-target') }, 'Move photo'),
        kind === 'group'
          ? h(antd.Image.PreviewGroup, { items: [src], preview, classNames })
          : h(antd.Image, { src, alt: 'Preview sample', preview, classNames }));
    }

    ReactDOM.flushSync(() => ReactDOM.createRoot(document.querySelector('main')).render(h(Fixture)));
    return antd.version;
  }, { kind, mode });
  assert.equal(version, antDesignReactReference.version);
}

/** Waits for the portal commit and records its host, image and node identity. */
async function observe(page, viewer, original) {
  await page.evaluate(() => new Promise(resolve =>
    requestAnimationFrame(() => requestAnimationFrame(resolve))));
  return viewer.evaluate((panel, previous) => ({
    target: panel.closest('[data-image-site]')?.id,
    image: panel.querySelector('img')?.src.split('#').at(-1),
    samePanel: panel === previous
  }), original);
}

/** Measures the unchanged-host update, the DOM-only change and the following image update. */
async function capture(browser, scripts, kind, mode) {
  const page = await browser.newPage({
    viewport,
    reducedMotion: 'reduce',
    locale: antDesignReactReference.locale,
    timezoneId: antDesignReactReference.timeZone
  });
  const diagnostics = [];
  page.on('pageerror', error => diagnostics.push(error.message));
  page.on('console', message => {
    if (['error', 'warning'].includes(message.type())) diagnostics.push(message.text());
  });
  try {
    await mount(page, scripts, kind, mode);
    await page.locator('#open-viewer').click();
    const viewer = page.locator('.image-container-update-viewer');
    await viewer.waitFor();
    const original = await viewer.elementHandle();
    const initial = await observe(page, viewer, original);

    await page.locator('#same-image').evaluate(button => button.click());
    const sameTarget = await observe(page, viewer, original);

    await page.evaluate(() => {
      document.getElementById('image-site-one').removeAttribute('data-image-target');
      document.getElementById('image-site-two').setAttribute('data-image-target', '');
    });
    const beforeUpdate = await observe(page, viewer, original);

    await page.locator('#move-image').evaluate(button => button.click());
    const moved = await observe(page, viewer, original);
    return { kind, mode, initial, sameTarget, beforeUpdate, moved, diagnostics };
  }
  finally {
    await page.close();
  }
}

const output = process.argv[2];
assert.ok(output, 'Pass the reference output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const cases = [];
  for (const kind of ['single', 'group']) {
    for (const mode of ['selector', 'local', 'provider']) {
      const observed = await capture(browser, scripts, kind, mode);
      assert.deepEqual(await capture(browser, scripts, kind, mode), observed);
      assert.deepEqual(observed.diagnostics, []);
      cases.push(observed);
    }
  }
  const reference = { ...antDesignReactReference, browser: browser.version(), viewport, repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
