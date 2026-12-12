// Records pointer and keyboard access when rc-picker's panel extends the document.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';

const profiles = [
  { id: 'date', kind: 'date', height: 240 },
  { id: 'datetime', kind: 'datetime', height: 240 },
  { id: 'range-body', kind: 'range', height: 240, container: 'body' },
  { id: 'time', kind: 'time', height: 240 },
  { id: 'time-range', kind: 'time-range', height: 240 },
  { id: 'long-page', kind: 'date', height: 240, pageHeight: 960 },
  { id: 'fits', kind: 'time', height: 420 }
];
const clippedProfile = { id: 'above-document', kind: 'date', height: 240, anchorTop: 180 };
const width = 1280;

/** Mounts the published picker with two consecutive tab stops at opposite panel edges. */
function render(page, profile) {
  return page.evaluate(profile => {
    const { React, ReactDOM, antd, dayjs } = window;
    const element = React.createElement;
    const host = document.getElementById('probe');
    if (profile.anchorTop) host.style.top = profile.anchorTop + 'px';
    const root = ReactDOM.createRoot(host);
    const isRange = profile.kind.endsWith('range');
    const date = dayjs('2026-05-14T10:24:30');
    const component = {
      date: antd.DatePicker, datetime: antd.DatePicker, range: antd.DatePicker.RangePicker,
      time: antd.TimePicker, 'time-range': antd.TimePicker.RangePicker
    }[profile.kind];
    const defaultValue = isRange ? [date, date.add(3, 'hour')] : date;
    const id = isRange ? { start: 'picker-scroll-field', end: 'picker-scroll-end' }
      : 'picker-scroll-field';
    if (profile.pageHeight) document.body.style.minHeight = profile.pageHeight + 'px';
    window.pickerScrollActions = 0;

    /** Keeps the source panel mounted intact while giving its top and bottom one native control each. */
    function panelRender(panel) {
      const buttonStyle = { position: 'absolute', left: 2, zIndex: 1 };
      return element('div', { style: { position: 'relative' } },
        element('button', { type: 'button', 'data-scroll-first': '',
          style: { ...buttonStyle, top: 2 } }, 'Top action'),
        element('button', { type: 'button', 'data-scroll-action': '',
          style: { ...buttonStyle, bottom: 2 }, onClick: () => window.pickerScrollActions++ },
        'Bottom action'), panel);
    }

    const picker = element(component, {
      id, defaultValue, needConfirm: true, panelRender,
      showTime: profile.kind === 'datetime' || undefined,
      getPopupContainer: profile.container === 'body' ? () => document.body : undefined
    });
    ReactDOM.flushSync(() => root.render(element(antd.ConfigProvider, {
      theme: { token: { motion: false } }
    }, picker)));
  }, profile);
}

/** Reads physical bounds and the actual root scroll range after the current paint. */
async function read(page) {
  return page.evaluate(async () => {
    for (let frame = 0; frame < 5; frame++) await new Promise(requestAnimationFrame);
    const root = document.scrollingElement;
    const popup = document.querySelector('.ant-picker-dropdown:not(.ant-picker-dropdown-hidden)');
    const trigger = document.querySelector('.ant-picker');
    const action = popup?.querySelector('[data-scroll-action]');
    const first = popup?.querySelector('[data-scroll-first]');

    /** Preserves the physical coordinates independently of the popup's CSS insets. */
    function rect(node) {
      const bounds = node?.getBoundingClientRect();
      return bounds ? [bounds.x, bounds.y, bounds.width, bounds.height].map(Math.round) : null;
    }

    return {
      scrollRange: root.scrollHeight - root.clientHeight, scrollY, popup: rect(popup),
      trigger: rect(trigger), action: rect(action), focused: Boolean(action?.matches(':focus')),
      first: rect(first), calls: window.pickerScrollActions
    };
  });
}

/** Opens the picker with a real pointer and waits for the bottom control to mount. */
async function open(page) {
  await page.locator('#picker-scroll-field').click();
  await page.locator('[data-scroll-action]').waitFor({ state: 'visible' });
}

/** Closes the popup from outside and restores the viewport for a new interaction. */
async function close(page) {
  await page.locator('#outside').click();
  await page.locator('[data-scroll-action]').waitFor({ state: 'hidden' });
  await page.evaluate(() => scrollTo(0, 0));
}

/** Clicks at the measured coordinates, without Playwright scrolling the control into view. */
async function pointerAction(page, action, height) {
  const [x, y, w, h] = action;
  assert.ok(y >= 0 && y + h <= height, 'The bottom action must be within the viewport');
  await page.mouse.click(x + w / 2, y + h / 2);
}

/** Verifies both document wheel and native Tab navigation from the upper authored control. */
async function observe(page, profile) {
  await render(page, profile);
  const closed = await read(page);
  assert.equal(closed.scrollRange > 0, Boolean(profile.pageHeight));
  await open(page);
  const opened = await read(page);
  const requested = opened.action[1] + opened.action[3] - profile.height + 4;
  const distance = Math.min(opened.scrollRange, Math.max(0, requested));
  if (distance) {
    await page.mouse.move(width - 42, profile.height / 2);
    await page.mouse.wheel(0, distance);
    await page.waitForFunction(() => scrollY > 0);
  }
  const afterWheel = await read(page);
  await pointerAction(page, afterWheel.action, profile.height);
  const afterClick = await read(page);
  assert.equal(afterClick.calls, 1);
  await close(page);
  const afterClose = await read(page);
  assert.equal(afterClose.scrollRange, closed.scrollRange);

  await open(page);
  await page.locator('[data-scroll-first]').focus();
  await page.keyboard.press('Tab');
  const afterTab = await read(page);
  assert.ok(afterTab.focused);
  assert.ok(afterTab.action[1] >= 0 && afterTab.action[1] + afterTab.action[3] <= profile.height);
  await page.keyboard.press('Enter');
  const afterEnter = await read(page);
  assert.equal(afterEnter.calls, 2);
  await close(page);

  return { closed, opened, afterWheel, afterClick, afterClose, afterTab, afterEnter };
}

/** Records the source case where flipping clips the upper controls above the document. */
async function observeAboveDocument(page, profile) {
  await render(page, profile);
  const closed = await read(page);
  await open(page);
  const opened = await read(page);
  assert.ok(opened.first[1] < 0);
  assert.equal(opened.scrollRange, closed.scrollRange);

  return { profile, closed, opened };
}

/** Uses the same verified packages in a fresh standards-mode document for each profile. */
async function capture(browser, scripts) {
  const { version, locale, timeZone: timezoneId } = antDesignReactReference;
  const cases = [];
  let aboveDocument;
  for (const profile of [...profiles, clippedProfile]) {
    const page = await browser.newPage({ viewport: { width, height: profile.height }, locale,
      timezoneId });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (message.type() === 'warning' || message.type() === 'error') errors.push(message.text());
    });
    try {
      await page.setContent(`<!doctype html>
        <div id="probe" style="position:absolute;left:520px;top:48px"></div>
        <button id="outside" type="button" style="position:fixed;right:8px;top:8px">
          Outside picker
        </button>`);
      for (const content of scripts) await page.addScriptTag({ content });
      assert.equal(await page.evaluate(() => window.antd.version), version);
      if (profile === clippedProfile) {
        aboveDocument = await observeAboveDocument(page, profile);
      }
      else {
        cases.push({ profile, ...await observe(page, profile) });
      }
      assert.deepEqual(errors, [], profile.id);
    }
    finally {
      await page.close();
    }
  }
  return { cases, aboveDocument };
}

const output = process.argv[2];
assert.ok(output, 'Pass the reference output path');
const { version, revision, archives, locale, timeZone } = antDesignReactReference;
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
  args: process.platform === 'linux' ? ['--enable-gpu', '--use-angle=vulkan'] : ['--enable-gpu']
});
try {
  const observations = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), observations);
  const reference = {
    version, revision, archiveSha256: archives[2].sha256, width, locale, timeZone, repeat: 2
  };
  writeFileSync(output, JSON.stringify({ reference, ...observations }, null, 2) + '\n');
}
finally {
  await browser.close();
}
