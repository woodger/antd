// Records competing keyboard focus requests through the unmodified Ant Design release.
import { strict as assert } from 'node:assert';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import keyboard from '../../reference/ant-design-picker-keyboard-reference.json' with { type: 'json' };
import editor from '../../reference/ant-design-picker-editor-options-reference.json' with { type: 'json' };
import { keyboardFocusItems, menuKeyboardFocusCases, observeMenuKeyboardFocus } from '../menu/menu-keyboard-focus-driver.ts';

const { version, revision, archives, locale, timeZone } = keyboard.reference;
const { dayjs: dayjsPin } = editor.reference;
const viewport = { width: 960, height: 640 };

/** Identifies the exact archive and JavaScript bytes used for a recording. */
function digest(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

/** Verifies the published archive and script before mounting Ant Design in the browser. */
function readScript({ name, member, sha256, scriptSha256 }) {
  const filename = `.upstream/artifacts/${name}`;
  assert.equal(digest(readFileSync(filename)), sha256, name);
  const script = execFileSync('tar', ['-xOzf', filename, member], { maxBuffer: 16 * 1024 ** 2 });
  assert.equal(digest(script), scriptSha256, member);
  return script.toString();
}

/** Mounts each variant with the same open-key owner as the Svelte fixture. */
async function mount(page, scripts, profile) {
  await page.setContent('<main id="mount" style="padding: 140px; width: 560px"></main>');
  for (const content of scripts) await page.addScriptTag({ content });
  const actual = await page.evaluate(({ items, profile }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useState } = React;

    /** Observes the callbacks while the owner accepts open keys, waits, or rejects them. */
    function Fixture() {
      const [keys, setKeys] = useState([]);
      const [events, setEvents] = useState([]);

      /** Matches the three-frame delay in the Native fixture. */
      function acceptOpen(next, remaining = 3) {
        if (remaining > 0) requestAnimationFrame(() => acceptOpen(next, remaining - 1));
        else setKeys(next);
      }

      const menu = {
        items,
        openKeys: profile.owner ? keys : undefined,
        triggerSubMenuAction: 'click',
        disabledOverflow: true,
        onOpenChange: next => {
          setEvents(previous => [...previous, ['open', next]]);
          if (profile.owner === 'deferred') acceptOpen(next);
        },
        onKeyDown: event => setEvents(previous => [...previous, ['key', event.key]])
      };
      const control = profile.dropdown
        ? h(antd.Dropdown, { menu, open: true, trigger: ['click'] },
          h('button', { type: 'button' }, 'Commands'))
        : h(antd.Menu, { ...menu, mode: profile.mode });

      return h(antd.ConfigProvider, { theme: { token: { motion: false } },
        direction: profile.rtl ? 'rtl' : 'ltr' }, control,
      h('output', { id: 'menu-keyboard-focus-events', hidden: true }, JSON.stringify(events)));
    }

    const root = ReactDOM.createRoot(document.getElementById('mount'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, { items: keyboardFocusItems, profile });
  assert.equal(actual, version);
}

/** Records each input sequence on a new page with an independent Menu owner. */
async function capture(browser, scripts) {
  const cases = {};
  for (const profile of menuKeyboardFocusCases) {
    const page = await browser.newPage({ viewport, locale, timezoneId: timeZone });
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) errors.push(message.text());
    });
    try {
      await mount(page, scripts, profile);
      cases[profile.id] = await observeMenuKeyboardFocus(page, profile);
      assert.deepEqual(errors, [], profile.id);
    }
    finally {
      await page.close();
    }
  }
  return cases;
}

const output = process.argv[2];
assert.ok(output, 'Pass the output path');
const [react, reactDOM, antd] = archives.map(readScript);
const dayjs = readFileSync('node_modules/dayjs/dayjs.min.js', 'utf8');
assert.equal(digest(dayjs), dayjsPin.sha256);
const scripts = [react, reactDOM, dayjs, antd];
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
  args: process.platform === 'linux' ? ['--enable-gpu', '--use-angle=vulkan'] : ['--enable-gpu']
});
try {
  const cases = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), cases);
  const reference = { version, revision, archives, dayjs: dayjsPin,
    viewport, locale, timeZone, browser: browser.version(), repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
