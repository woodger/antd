// Records the separate title and menu actions in the published React Breadcrumb.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';

const profiles = ['link', 'action', 'custom'];

/** Keeps the same title, href, custom arrow and open callbacks as the native fixture. */
async function mount(page, scripts, profile) {
  await page.setContent(
    '<!doctype html><main id="probe" style="padding-inline-start:200px"></main>'
  );
  for (const content of scripts) await page.addScriptTag({ content });

  const version = await page.evaluate(profile => {
    const { React, ReactDOM, antd } = window;
    const { createElement: element, useState } = React;

    /** Appends the title and dropdown notifications in delivery order. */
    function Fixture() {
      const [events, setEvents] = useState([]);

      /** Keeps multiple callbacks from the same click in the log. */
      function log(event) {
        setEvents(previous => [...previous, event]);
      }

      const items = [{
        title: 'Parent',
        href: profile === 'action' ? undefined : '#parent',
        'data-trail-title': 'parent',
        onClick: () => log('title'),
        menu: { items: [{ key: 'direct', label: 'Direct' }] },
        dropdownProps: {
          trigger: ['click'],
          onOpenChange: (open, info) => log(`open:${open}:${info.source}`)
        }
      }];
      const dropdownIcon = profile === 'custom'
        ? element('span', { 'data-trail-arrow': true, 'aria-hidden': true }, '+') : undefined;
      return element(antd.ConfigProvider, { theme: { token: { motion: false } } },
        element(antd.Breadcrumb, { items, dropdownIcon, 'aria-label': 'Breadcrumb navigation' }),
        element('output', { 'aria-label': 'Breadcrumb menu events' }, JSON.stringify(events)));
    }

    const root = ReactDOM.createRoot(document.getElementById('probe'));
    ReactDOM.flushSync(() => root.render(element(Fixture)));
    return antd.version;
  }, profile);
  assert.equal(version, antDesignReactReference.version);
}

/** Captures the hash, popup visibility and events after each physical click. */
async function exercise(page, profile) {
  const arrow = page.locator(profile === 'custom' ? '[data-trail-arrow]' : '.anticon-down');
  const title = page.locator('[data-trail-title]');
  const trigger = page.locator('.ant-breadcrumb-overlay-link');
  const popup = page.locator('.ant-dropdown-menu');
  const log = page.getByLabel('Breadcrumb menu events');
  const frames = [];

  for (const [target, open] of [[arrow, true], [arrow, false], [title, true]]) {
    await target.click();
    await popup.waitFor({ state: open ? 'visible' : 'hidden' });
    const hash = await page.evaluate(() => location.hash);
    const events = JSON.parse(await log.innerText());
    const group = await trigger.boundingBox();
    const panel = await popup.boundingBox();
    assert.ok(group);
    const centered = panel === null ? null
      : Math.abs(panel.x + panel.width / 2 - group.x - group.width / 2) < 1;
    frames.push({ hash, open: await popup.isVisible(), events, centered });
  }
  return frames;
}

/** Uses a new document for each authored trigger profile. */
async function capture(browser, scripts) {
  const cases = {};
  for (const profile of profiles) {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) errors.push(message.text());
    });

    try {
      await mount(page, scripts, profile);
      cases[profile] = await exercise(page, profile);
      assert.deepEqual(errors, [], profile);
    }
    finally {
      await page.close();
    }
  }
  return cases;
}

const output = process.argv[2];
assert.ok(output, 'Pass the output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
  args: process.platform === 'linux' ? ['--enable-gpu', '--use-angle=vulkan'] : ['--enable-gpu']
});
try {
  const cases = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), cases);
  const { version, revision, archives, dayjs } = antDesignReactReference;
  const reference = { version, revision, archives, dayjs, browser: browser.version(), repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
