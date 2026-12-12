// Records Sider collapse requests when its owner changes state or listeners during an event.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';

const widths = { wide: 960, narrow: 640, smaller: 500 };
const height = 720;
const profiles = [
  { id: 'uncontrolled-refresh', steps: ['narrow', 'refresh', 'click', 'wide', 'narrow'] },
  { id: 'initial-narrow', start: 'narrow', steps: ['click', 'wide', 'narrow'] },
  { id: 'controlled-reject', control: 'reject', steps: ['narrow', 'click', 'wide', 'set-collapsed', 'click'] },
  { id: 'controlled-accept', control: 'accept', steps: ['narrow', 'wide', 'click', 'click'] },
  { id: 'controlled-release', control: 'reject', initialCollapsed: true, defaultCollapsed: true,
    steps: ['release', 'change-query', 'smaller', 'wide'] },
  { id: 'replace-callback', duringBreakpoint: 'replace', steps: ['narrow', 'wide', 'narrow'] },
  { id: 'clear-callback', duringBreakpoint: 'clear', steps: ['narrow', 'wide'] },
  { id: 'accept-in-breakpoint', control: 'reject', duringBreakpoint: 'accept', steps: ['narrow', 'wide', 'click'] },
  { id: 'unmount-in-breakpoint', duringBreakpoint: 'unmount', steps: ['narrow', 'wide', 'narrow'] },
  { id: 'replace-breakpoint', duringBreakpoint: 'change-query',
    steps: ['narrow', 'smaller', 'disable-query', 'wide', 'smaller'] },
  { id: 'release-and-toggle', start: 'narrow', control: 'reject', initialCollapsed: true,
    steps: ['release', 'click', 'refresh', 'click'] },
  { id: 'release-and-repeat-rejected-toggle', control: 'reject',
    steps: ['click', 'release', 'click', 'click'] }
];

/** Mounts a real Sider whose callbacks retain the revision of their owner render. */
function mount(page, profile) {
  return page.evaluate(profile => {
    const { antd, React, ReactDOM } = window;
    const element = React.createElement;
    const log = window.siderEvents = [];

    function Owner() {
      const [revision, setRevision] = React.useState(0);
      const [shown, setShown] = React.useState(true);
      const [breakpoint, setBreakpoint] = React.useState('md');
      const [collapsed, setCollapsed] = React.useState(
        profile.control ? profile.initialCollapsed ?? false : undefined
      );

      /** Replaces the listeners before the current media callback can request collapse. */
      function onBreakpoint(broken) {
        log.push(['breakpoint', revision, broken]);
        const mutation = profile.duringBreakpoint;
        if (revision || !broken || !mutation) return;

        ReactDOM.flushSync(() => {
          setRevision(1);
          if (mutation === 'accept') setCollapsed(broken);
          if (mutation === 'change-query') setBreakpoint('sm');
          if (mutation === 'unmount') setShown(false);
        });
      }

      /** Accepts requests only in the accepting controlled profile. */
      function onCollapse(next, source) {
        log.push(['collapse', revision, next, source]);
        if (profile.control === 'accept') setCollapsed(next);
      }

      const sider = shown ? element(antd.Layout.Sider, {
        id: 'owner-sider', breakpoint, collapsed, defaultCollapsed: profile.defaultCollapsed,
        collapsible: true, onBreakpoint,
        onCollapse: profile.duringBreakpoint === 'clear' && revision ? undefined : onCollapse
      }, 'Sidebar') : null;
      return element(antd.ConfigProvider, { theme: { token: { motion: false } } },
        sider,
        element('button', { id: 'refresh', onClick: () => setRevision(revision + 1) }, 'Refresh'),
        element('button', { id: 'release', onClick: () => setCollapsed(undefined) }, 'Release'),
        element('button', { id: 'set-collapsed', onClick: () => setCollapsed(true) }, 'Collapse'),
        element('button', { id: 'change-query', onClick: () => setBreakpoint('sm') }, 'Change query'),
        element('button', { id: 'disable-query', onClick: () => setBreakpoint(undefined) }, 'Disable query'));
    }

    const root = ReactDOM.createRoot(document.getElementById('probe'));
    ReactDOM.flushSync(() => root.render(element(Owner)));
    window.originalSider = document.getElementById('owner-sider');
  }, profile);
}

/** Lets viewport events and the resulting renders finish before reading one action's trace. */
function readFrame(page, step) {
  return page.evaluate(async step => {
    for (let frame = 0; frame < 4; frame++) {
      const nextFrame = new Promise(requestAnimationFrame);
      await nextFrame;
    }
    const node = document.getElementById('owner-sider');
    const sider = node ? {
      width: getComputedStyle(node).width,
      below: node.classList.contains('ant-layout-sider-below'),
      sameNode: node === window.originalSider
    } : null;
    return { step, sider, events: window.siderEvents.splice(0) };
  }, step);
}

/** Exercises state requests, real media-query changes, and owner updates. */
async function observe(page, profile) {
  await mount(page, profile);
  const frames = [await readFrame(page, 'initial')];
  for (const step of profile.steps) {
    if (step in widths) await page.setViewportSize({ width: widths[step], height });
    else if (step === 'click') await page.locator('#owner-sider .ant-layout-sider-trigger').click();
    else await page.locator(`#${step}`).click();

    frames.push(await readFrame(page, step));
  }
  return frames;
}

/** Captures each profile against the verified published React build in a clean document. */
async function capture(browser, scripts) {
  const { version, locale, timeZone: timezoneId } = antDesignReactReference;
  const cases = [];
  for (const profile of profiles) {
    const viewport = { width: widths[profile.start ?? 'wide'], height };
    const page = await browser.newPage({ viewport, locale, timezoneId });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (message.type() === 'warning' || message.type() === 'error') errors.push(message.text());
    });
    try {
      await page.setContent('<!doctype html><div id="probe"></div>');
      for (const content of scripts) await page.addScriptTag({ content });
      assert.equal(await page.evaluate(() => window.antd.version), version);
      cases.push({ profile, frames: await observe(page, profile) });
      assert.deepEqual(errors, [], profile.id);
    }
    finally {
      await page.close();
    }
  }
  return cases;
}

const output = process.argv[2];
assert.ok(output, 'Pass the reference output path');
const { version, revision, archives, locale, timeZone } = antDesignReactReference;
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const cases = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), cases);
  const reference = { version, revision, archiveSha256: archives[2].sha256, locale, timeZone, repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, widths, height, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
