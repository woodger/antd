// Records thumbnail activation when the owner updates or removes the stock React Image.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import { imageOne, imageTwo } from './image-data.ts';

/** Mounts the stock Image or PreviewGroup with a controlled open prop and rendered listeners. */
function mountImage({ component, owner, first, second }) {
  const h = React.createElement;
  const group = component === 'group';

  /** Carries the render revision into both callbacks so callback replacement is visible. */
  function Owner() {
    const [open, setOpen] = React.useState(false);
    const [mounted, setMounted] = React.useState(true);
    const [revision, setRevision] = React.useState(0);
    const [events, setEvents] = React.useState([]);

    /** Accepts the open request and optionally commits the next render inside the callback. */
    function onOpenChange(next, info) {
      setEvents(previous => [...previous, ['open', revision, next, info?.current ?? null]]);

      /** Updates visibility, replaces the callbacks, and removes the image in the removal case. */
      function accept() {
        setOpen(next);
        setRevision(revision + 1);
        if (owner === 'remove') setMounted(false);
      }

      if (owner === 'batched') accept();
      else ReactDOM.flushSync(accept);
    }

    /** Reports which render received the original click. */
    function onClick(event) {
      const entry = ['click', revision, event.type];
      setEvents(previous => [...previous, entry]);
    }

    const preview = { open, onOpenChange };
    const selected = h(antd.Image, { src: second, alt: 'Second photo', width: 96, height: 64,
      onClick, preview: group ? true : preview });
    const thumbnail = group ? h(antd.Image.PreviewGroup, { preview },
      h(antd.Image, { src: first, alt: 'First photo', width: 96, height: 64 }), selected) : selected;

    return h('section', { 'data-revision': revision },
      h(antd.ConfigProvider, { theme: { token: { motion: false } } }, mounted && thumbnail),
      h('output', { id: 'events' }, JSON.stringify(events)),
      h('button', { onClick: () => setOpen(true) }, 'Open preview'));
  }

  ReactDOM.createRoot(document.querySelector('main')).render(h(Owner));
  return antd.version;
}

/** Waits for the open effect and observes the image selected by the stock viewer. */
async function readSelection(viewer) {
  const image = viewer.locator('img.ant-image-preview-img');
  await image.waitFor();
  await viewer.page().evaluate(() => new Promise(resolve => {
    requestAnimationFrame(() => requestAnimationFrame(resolve));
  }));

  const source = await image.getAttribute('src');
  assert.ok(source === imageOne || source === imageTwo);
  const count = await viewer.locator('.ant-image-preview-progress').allTextContents();
  return { image: source === imageOne ? 'first' : 'second', count: count[0] ?? null };
}

/** Records the open, close, and independent reopen in a fresh page for each owner profile. */
async function capture(browser, scripts, profile) {
  const { locale, timeZone, version } = antDesignReactReference;
  const page = await browser.newPage({ locale, timezoneId: timeZone });
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error' || message.type() === 'warning') errors.push(message.text());
  });

  try {
    await page.setContent('<!doctype html><main></main>');
    for (const content of scripts) await page.addScriptTag({ content });
    assert.equal(await page.evaluate(mountImage, { ...profile, first: imageOne, second: imageTwo }), version);

    const trigger = page.locator('img.ant-image-img[alt="Second photo"]');
    const viewer = page.getByRole('dialog');
    const events = page.locator('#events');
    await trigger.click();
    await page.locator('main section[data-revision="1"]').waitFor();

    const mounted = profile.owner !== 'remove';
    const selection = mounted ? await readSelection(viewer) : null;
    if (!mounted) {
      await trigger.waitFor({ state: 'detached' });
      await viewer.waitFor({ state: 'hidden' });
    }
    const opened = { selection, events: JSON.parse(await events.textContent()) };

    let closed = null;
    let reopened = null;
    if (mounted) {
      await viewer.locator('.ant-image-preview-close').click();
      await viewer.waitFor({ state: 'hidden' });
      await page.locator('main section[data-revision="2"]').waitFor();
      closed = JSON.parse(await events.textContent());
      if (profile.component === 'group') {
        await page.getByRole('button', { name: 'Open preview', exact: true }).click();
        reopened = { selection: await readSelection(viewer), events: JSON.parse(await events.textContent()) };
      }
    }

    assert.deepEqual(errors, [], JSON.stringify(profile));
    return { ...profile, opened, closed, reopened };
  }
  finally {
    await page.close();
  }
}

const output = process.argv[2] ?? new URL('../../reference/ant-design-image-open-owner-reference.json', import.meta.url);
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });

try {
  const cases = [];
  for (const component of ['group', 'single']) {
    const owners = component === 'group' ? ['batched', 'sync', 'remove'] : ['sync', 'remove'];
    for (const owner of owners) {
      const profile = { component, owner };
      const sample = await capture(browser, scripts, profile);
      assert.deepEqual(await capture(browser, scripts, profile), sample);
      cases.push(sample);
    }
  }

  const reference = { ...antDesignReactReference, browser: browser.version(), repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
