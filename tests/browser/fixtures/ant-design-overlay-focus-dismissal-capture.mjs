// Records focus, hover, and touch visibility requests from the pinned React build.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  observeOverlayFocusDismissal, overlayFocusDismissalProfiles
} from '../popup/overlay-focus-dismissal-driver.ts';

const { version, revision, archives, dayjs, locale, timeZone } = antDesignReactReference;
const viewport = { width: 1024, height: 640 };

/** Mounts one overlay and the separate control that keeps focus during a real press. */
function mountFixture(profile) {
  const { createElement: h, useState } = React;
  const { ConfigProvider, Popconfirm, Popover, Tooltip, Typography } = antd;
  const defaults = { trigger: 'focus' };
  const providerProps = { theme: { token: { motion: false } } };
  if (profile.inherit) {
    providerProps[profile.family] = defaults;
  }

  /** Keeps the outside control's default focus change separate from its pointer events. */
  function preserveFocus(event) {
    event.preventDefault();
  }

  /** Uses the named host only in the portaled profile. */
  function getPopupContainer() {
    return document.getElementById('focus-dismissal-host');
  }

  /** Renders the authored trigger actions and records visibility proposals. */
  function Fixture() {
    const [requests, setRequests] = useState([]);
    const [hideAction, setHideAction] = useState();

    /** Records visibility without owning it. */
    function recordVisibility(open) {
      setRequests(previous => [...previous, open]);
    }

    /** Changes only the close action on an already-open instance. */
    function enableClickDismissal() {
      setHideAction(['click']);
    }

    const options = {
      title: 'Focus dismissal panel',
      trigger: profile.inherit ? undefined : profile.trigger ?? 'focus',
      getPopupContainer: profile.portal ? getPopupContainer : undefined,
      unique: Boolean(profile.shared),
      rootClassName: 'focus-dismissal-panel',
      onOpenChange: recordVisibility,
      hideAction
    };

    /** Applies the same options through each owner and the Typography delegate. */
    function renderOverlay() {
      const button = h('button', {
        id: 'focus-dismissal-anchor', type: 'button'
      }, 'Focused trigger');
      if (profile.family === 'tooltip') return h(Tooltip, options, button);
      if (profile.family === 'popover') {
        return h(Popover, { ...options, content: 'Popover body' }, button);
      }
      if (profile.family === 'popconfirm') return h(Popconfirm, options, button);
      return h(Typography.Text, {
        id: 'focus-dismissal-anchor', tabIndex: 0, style: { display: 'inline-block', width: 95 },
        ellipsis: { tooltip: options }
      }, 'The quick brown fox jumped over a lazy dog that was ready for bed');
    }

    return h(React.Fragment, null,
      h('div', { style: { margin: '140px 120px' } },
        h(ConfigProvider, providerProps, h(Tooltip.UniqueProvider, null, renderOverlay()))),
      h('button', {
        id: 'focus-dismissal-outside', type: 'button', onMouseDown: preserveFocus
      }, 'Outside'),
      h('button', {
        id: 'focus-dismissal-change', type: 'button', onClick: enableClickDismissal
      }, 'Enable click to close'),
      h('output', { id: 'focus-dismissal-events' }, JSON.stringify(requests)),
      profile.portal && h('div', { id: 'focus-dismissal-host' })
    );
  }

  const root = ReactDOM.createRoot(document.getElementById('root'));
  ReactDOM.flushSync(() => root.render(h(Fixture)));
}

/** Runs every profile on a fresh page with the same verified script bytes. */
async function capture(browser, scripts) {
  const cases = {};
  for (const profile of overlayFocusDismissalProfiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId: timeZone });
    page.setDefaultTimeout(7500);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['error', 'warning'].includes(message.type())) errors.push(message.text());
    });

    try {
      await page.setContent('<!doctype html><body style="margin:0"><div id="root"></div></body>');
      for (const content of scripts) await page.addScriptTag({ content });
      assert.equal(await page.evaluate(() => antd.version), version);
      await page.evaluate(mountFixture, profile);

      cases[profile.id] = await observeOverlayFocusDismissal(page, profile);
      assert.deepEqual(errors, [], profile.id);
    }
    catch (error) {
      throw new Error(`Could not capture ${profile.id}`, { cause: error });
    }
    finally {
      await page.close();
    }
  }
  return cases;
}

const [output] = process.argv.slice(2);
assert.ok(output, 'Pass the reference output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const cases = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), cases);
  const reference = { version, revision, archives, dayjs, viewport, locale, timeZone,
    browser: browser.version(), repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
