// Captures clicks that reach the published Tooltip and Popover popup surfaces.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';

const viewport = { width: 1040, height: 760 };
const profiles = [
  { id: 'tooltip', kind: 'tooltip' },
  { id: 'tooltip-portal', kind: 'tooltip', portal: true },
  { id: 'tooltip-shared', kind: 'tooltip', shared: true },
  { id: 'tooltip-opt-out', kind: 'tooltip', shared: true, separate: true },
  { id: 'popover', kind: 'popover' },
  { id: 'popover-shared', kind: 'popover', shared: true },
  { id: 'typography', kind: 'typography' },
  { id: 'slider-single', kind: 'slider', slider: 'single' },
  { id: 'slider-active-range', kind: 'slider', slider: 'active-range' },
  { id: 'slider-pinned-range', kind: 'slider', slider: 'pinned-range' }
];

const longText = 'This paragraph must wrap onto several lines before its hint is shown. '.repeat(4);

/** Mounts a public component and optionally replaces its popup listener. */
async function renderProfile(page, profile, owner) {
  await page.evaluate(({ profile, owner, longText }) => {
    const { React, ReactDOM, antd } = window;
    const host = document.getElementById('probe-root');
    const root = window.popupClickRoot ??= ReactDOM.createRoot(host);
    const events = window.popupClickEvents ??= [];
    const element = React.createElement;
    const { ConfigProvider, Tooltip, Popover, Slider, Typography } = antd;

    /** Keeps popup clicks from starting a Slider drag or moving focus from the thumb. */
    function stopFocus(event) {
      event.preventDefault();
      event.stopPropagation();
    }

    /** Renders actions that bubble, cancel their default, or stop propagation. */
    function content(value = 'text') {
      return element('div', null, ['normal', 'prevent', 'stop'].map(action => (
        element('button', {
          key: action,
          type: 'button',
          onMouseDown: stopFocus,
          onClick: event => {
            if (action === 'prevent') event.preventDefault();
            if (action === 'stop') event.stopPropagation();
            events.push(['content', owner, action, value, event.defaultPrevented]);
          }
        }, `${action} ${value}`)
      )));
    }

    /** Records the current popup surface and the child event state at the bubble stage. */
    function recordPopupClick(event) {
      events.push(['popup', owner, event.target.textContent, event.defaultPrevented,
        event.currentTarget.classList.contains('delegation-probe-popup'), event.button]);
    }

    const options = {
      open: true,
      trigger: [],
      arrow: false,
      rootClassName: 'delegation-probe-popup',
      mouseEnterDelay: 0,
      mouseLeaveDelay: 0,
      onPopupClick: recordPopupClick,
      ...(profile.portal ? { getPopupContainer: () => document.getElementById('probe-portal') } : {}),
      ...(profile.kind === 'popover' && profile.shared ? { unique: true } : {}),
      ...(profile.separate ? { unique: false } : {})
    };

    /** Uses the component's own trigger and renderer for each delegate. */
    function renderControl() {
      const child = element('button', { type: 'button' }, 'Delegated trigger');
      if (profile.kind === 'slider') {
        const range = profile.slider !== 'single';
        return element(Slider, {
          range,
          style: { width: 460 },
          defaultValue: range ? [25, 75] : 25,
          tooltip: {
            ...options,
            open: profile.slider === 'active-range' ? undefined : true,
            formatter: content
          }
        });
      }
      if (profile.kind === 'typography') {
        return element(Typography.Paragraph, {
          style: { width: 220 },
          ellipsis: { rows: 1, onEllipsis() {}, tooltip: { ...options, title: content() } }
        }, longText);
      }
      if (profile.kind === 'popover') {
        return element(Popover, { ...options, content: content() }, child);
      }
      return element(Tooltip, { ...options, title: content() }, child);
    }

    const control = renderControl();
    const tree = profile.shared ? element(Tooltip.UniqueProvider, null, control) : control;
    ReactDOM.flushSync(() => root.render(element(ConfigProvider,
      { theme: { token: { motion: false } } }, tree)));
  }, { profile, owner, longText });
}

/** Clicks real content, then checks which listener runs after the owner replaces it. */
async function observe(page, profile) {
  await renderProfile(page, profile, 'first');
  const activeRange = profile.slider === 'active-range';
  const value = activeRange ? 75 : profile.slider ? 25 : 'text';

  /** Gives each active-range click its own focus session and lets mouseup settle. */
  async function click(action, target = value) {
    const button = page.getByRole('button', { name: `${action} ${target}`, exact: true });
    const handle = activeRange ? page.getByRole('slider').last() : undefined;
    await handle?.focus();
    await button.click();
    if (handle) {
      await page.mouse.move(12, viewport.height - 12);
      await handle.blur();
      await button.waitFor({ state: 'hidden' });
      await page.evaluate(() => new Promise(resolve => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve(null)));
      }));
    }
  }

  await click('normal');
  await click('prevent');
  await click('stop');
  if (profile.id === 'tooltip') {
    await page.getByRole('button', { name: 'normal text', exact: true }).press('Enter');
  }
  if (profile.slider === 'pinned-range') {
    await click('normal', 75);
  }

  await renderProfile(page, profile, 'updated');
  await click('normal');
  return page.getByRole('button', {
    name: `normal ${value}`, exact: true, includeHidden: true
  }).evaluate(button => {
    const popup = button.closest('.delegation-probe-popup');
    return {
      events: window.popupClickEvents,
      customizedContainer: Boolean(popup?.closest('#probe-portal')),
      sharedSurface: Boolean(popup?.matches('[class*="-unique-controlled"]'))
    };
  });
}

/** Records each profile in a fresh document using the verified UMD releases. */
async function capture(browser, scripts) {
  const { version, locale, timeZone: timezoneId } = antDesignReactReference;
  const cases = [];
  for (const profile of profiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId });
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (message.type() === 'error' || message.type() === 'warning') errors.push(message.text());
    });
    try {
      await page.setContent('<div id="probe-root" style="margin:180px 150px 100px"></div>'
        + '<div id="probe-portal"></div>');
      for (const content of scripts) {
        await page.addScriptTag({ content });
      }
      assert.equal(await page.evaluate(() => window.antd.version), version);

      cases.push({ profile, observed: await observe(page, profile) });
      assert.deepEqual(errors, [], profile.id);
    }
    catch (cause) {
      throw new Error(`Unable to capture ${profile.id}`, { cause });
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
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
  args: process.platform === 'linux' ? ['--enable-gpu', '--use-angle=vulkan'] : ['--enable-gpu']
});
try {
  const cases = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), cases);
  const reference = { version, revision, archiveSha256: archives[2].sha256,
    locale, timeZone, viewport, repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
