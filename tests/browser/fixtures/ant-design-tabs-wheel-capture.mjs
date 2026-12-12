// Measures wheel scrolling in the published Tabs navigation strip.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';

const viewport = { width: 960, height: 720 };
const profiles = [
  { id: 'top-overflow', placement: 'top', dir: 'ltr', count: 12 },
  { id: 'bottom-rtl-overflow', placement: 'bottom', dir: 'rtl', count: 12 },
  { id: 'start-overflow', placement: 'start', dir: 'ltr', count: 12 },
  { id: 'end-rtl-overflow', placement: 'end', dir: 'rtl', count: 12 },
  { id: 'top-fits', placement: 'top', dir: 'ltr', count: 2 },
  { id: 'start-fits', placement: 'start', dir: 'ltr', count: 2 }
];

/** Uses real mouse wheel events at the boundaries and exact deltas for diagonal input. */
function stepsFor(profile, vertical) {
  if (profile.count === 2) {
    return [
      { id: 'page-scroll', x: 0, y: 36, pointer: true },
      { id: 'unhandled-diagonal', x: 14, y: -8 }
    ];
  }

  const sign = !vertical && profile.dir === 'rtl' ? -1 : 1;
  return [
    { id: 'initial-tie', x: -12, y: 12 },
    { id: 'x-dominant', x: 28, y: -16 },
    { id: 'x-tie', x: -15, y: 15 },
    { id: 'y-dominant', x: -8, y: 32 },
    { id: 'y-tie', x: 19, y: -19 },
    { id: 'line-delta', x: 3, y: 0, deltaMode: 1 },
    { id: 'start', x: 0, y: -2000 },
    { id: 'before-start', x: 0, y: -24, pointer: true },
    { id: 'mouse-wheel', x: 0, y: 48, pointer: true },
    { id: 'end', x: 0, y: 2000, end: true },
    { id: 'after-end', x: 0, y: 24, pointer: true, end: true }
  ].map(step => ({ ...step, x: step.x * sign, y: step.y * sign }));
}

/** Renders the official component with fixed cells and records its public scroll callbacks. */
async function mountTabs(page, profile) {
  await page.evaluate(profile => {
    const { React, ReactDOM, antd } = window;
    const events = [];
    const wheels = [];
    window.tabsWheelEvents = events;
    window.tabsWheels = wheels;
    const create = React.createElement;
    const items = Array.from({ length: profile.count }, (_, index) => ({
      key: String(index + 1), label: `Tab ${index + 1}`, children: `Panel ${index + 1}`
    }));
    const root = ReactDOM.createRoot(document.getElementById('probe'));
    ReactDOM.flushSync(() => root.render(create(antd.ConfigProvider,
      { direction: profile.dir, theme: { token: { motion: false } } },
      create(antd.Tabs, {
        items, tabPlacement: profile.placement, animated: false, tabBarGutter: 10,
        more: { trigger: 'click' },
        style: { width: 330, height: 174 },
        styles: { item: { width: 88, height: 40, padding: 0 } },
        onTabScroll: ({ direction }) => events.push(direction)
      })
    )));

    document.addEventListener('wheel', event => {
      if (event.target.closest('.ant-tabs-nav-wrap')) wheels.push(event.defaultPrevented);
    }, { passive: true });
  }, profile);
}

/** Uses the list's position relative to the viewport so page scroll cancels out. */
function measure(page, vertical, rtl) {
  return page.evaluate(({ vertical, rtl }) => {
    const wrap = document.querySelector('#probe .ant-tabs-nav-wrap');
    const list = document.querySelector('#probe .ant-tabs-nav-list');
    const view = wrap.getBoundingClientRect();
    const content = list.getBoundingClientRect();
    const edge = vertical ? content.bottom - view.bottom
      : rtl ? view.left - content.left : content.right - view.right;
    return {
      offset: Math.round(vertical ? content.top - view.top : content.left - view.left),
      atEnd: Math.abs(edge) <= 1,
      pageScroll: window.scrollY,
      events: window.tabsWheelEvents,
      prevented: window.tabsWheels.at(-1),
      focused: document.activeElement.matches('[role="tab"]'),
      active: document.querySelector('#probe .ant-tabs-tab-active')?.dataset.nodeKey
    };
  }, { vertical, rtl });
}

/** Performs the indicated wheel event on the actual navigation viewport. */
async function wheel(page, wrap, step) {
  if (step.pointer) {
    const box = await wrap.boundingBox();
    assert.ok(box, 'The scrollable header has a box');
    await page.mouse.move(box.x + box.width / 2, box.y + 15);
    await page.mouse.wheel(step.x, step.y);
  }
  else {
    await wrap.evaluate((target, { x, y, deltaMode }) => {
      const event = new WheelEvent('wheel', {
        bubbles: true, cancelable: true, deltaX: x, deltaY: y, deltaMode
      });
      target.dispatchEvent(event);
    }, step);
  }

  await page.evaluate(() => new Promise(resolve => {
    requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  }));
}

/** Captures each case in a fresh document with the same installed package and direction. */
async function capture(browser, scripts) {
  const { version, locale, timeZone: timezoneId } = antDesignReactReference;
  const cases = [];
  for (const profile of profiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (message.type() === 'error' || message.type() === 'warning') errors.push(message.text());
    });
    try {
      await page.setContent('<div id="probe" style="margin:180px 40px 1100px"></div>');
      for (const content of scripts) await page.addScriptTag({ content });
      assert.equal(await page.evaluate(() => window.antd.version), version);
      await mountTabs(page, profile);

      const wrap = page.locator('#probe .ant-tabs-nav-wrap');
      await page.getByRole('tab', { name: /Tab 1$/ }).first().focus();
      await page.evaluate(() => window.scrollTo(0, 80));
      const vertical = profile.placement === 'start' || profile.placement === 'end';
      const rtl = profile.dir === 'rtl';
      const initial = await measure(page, vertical, rtl);
      const frames = [];
      for (const step of stepsFor(profile, vertical)) {
        await wheel(page, wrap, step);
        const state = await measure(page, vertical, rtl);
        assert.equal(typeof state.prevented, 'boolean', step.id);
        frames.push({
          step, ...state, offset: state.offset - initial.offset, pageScroll: state.pageScroll - 80
        });
      }
      assert.deepEqual(errors, [], profile.id);
      cases.push({ profile, frames });
    }
    finally {
      await page.close();
    }
  }
  return cases;
}

const output = process.argv[2];
assert.ok(output, 'Pass the output path for the reference');
const { version, revision, archives, locale, timeZone } = antDesignReactReference;
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
  args: process.platform === 'linux' ? ['--enable-gpu', '--use-angle=vulkan'] : ['--enable-gpu']
});
try {
  const cases = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), cases);
  const reference = {
    version, revision, archiveSha256: archives[2].sha256, locale, timeZone, viewport, repeat: 2
  };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
