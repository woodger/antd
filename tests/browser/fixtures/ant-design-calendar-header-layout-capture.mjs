// Captures themed Calendar header bounds from the verified Ant Design release.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { snapshotCalendarHeaderLayout } from '../calendar-prefix-metrics.ts';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';

const { version, locale, timeZone } = antDesignReactReference;
const now = new Date('2024-09-15T03:00:00.000Z');
const height = 900;
const cases = [
  { width: 300, viewport: 1280, direction: 'ltr' },
  { width: 320, viewport: 1280, direction: 'ltr' },
  { width: 380, viewport: 1280, direction: 'ltr' },
  { width: 400, viewport: 1280, direction: 'ltr' },
  { width: 320, viewport: 481, direction: 'ltr' },
  { width: 320, viewport: 480, direction: 'ltr' },
  { width: 320, viewport: 1280, direction: 'rtl' },
  { width: 400, viewport: 1280, direction: 'rtl' }
];

/** Applies the same public style and theme inputs as the package replay. */
async function renderCalendar(page, sample) {
  await page.setViewportSize({ width: sample.viewport, height });
  const actualVersion = await page.evaluate(({ width, direction }) => {
    const { React, ReactDOM, dayjs, antd } = window;
    const h = React.createElement;
    const root = window.calendarHeaderOwner ??= ReactDOM.createRoot(document.getElementById('root'));
    const value = dayjs('2024-09-15T12:34:56.789Z');
    const theme = {
      cssVar: {}, token: { motion: false }, components: {
        Calendar: { yearControlWidth: 110, monthControlWidth: 100, miniContentHeight: 280,
          itemActiveBg: '#fff1b8', fontSize: 16 },
        Select: { fontSize: 15 }, Radio: { fontSize: 16 }
      }
    };
    ReactDOM.flushSync(() => root.render(h(antd.ConfigProvider, { prefixCls: 'suite', direction, theme },
      h(antd.Calendar, { prefixCls: 'dates', value, fullscreen: false, style: { width } }))));
    return antd.version;
  }, sample);
  assert.equal(actualVersion, version);
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => resolve())));
}

/** Captures geometric effects of width, responsive stacking, and RTL on the real controls. */
async function capture(browser, scripts) {
  const page = await browser.newPage({ viewport: { width: 1280, height }, locale, timezoneId: timeZone });
  const diagnostics = [];
  page.on('pageerror', error => diagnostics.push(error.message));
  page.on('console', message => {
    if (message.type() === 'warning' || message.type() === 'error') diagnostics.push(message.text());
  });
  try {
    await page.clock.setFixedTime(now);
    await page.setContent('<main id="root" style="width:760px;padding:16px"></main>');
    for (const content of scripts) await page.addScriptTag({ content });

    const result = [];
    for (const sample of cases) {
      await renderCalendar(page, sample);
      const layout = await page.evaluate(snapshotCalendarHeaderLayout);
      result.push({ ...sample, layout });
    }
    assert.deepEqual(diagnostics, []);
    return result;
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
  const samples = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), samples);

  const reference = { ...antDesignReactReference, now: now.toISOString(), height, repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, samples }, null, 2) + '\n');
}
finally {
  await browser.close();
}
