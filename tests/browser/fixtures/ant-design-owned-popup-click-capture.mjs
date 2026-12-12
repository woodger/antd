// Records nested popup clicks against independently verified Ant Design React scripts.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import {
  observeOwnedPopupClicks, ownedPopupClickProfiles, readOwnedPopupClick
} from '../popup/owned-popup-click-driver.ts';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';

const { version, revision, archives, dayjs, locale, timeZone } = antDesignReactReference;
const viewport = { width: 1150, height: 780 };

/** Mounts the owner with a controlled popup and an independently portaled Select list. */
function mountFixture(profile) {
  const { createElement: h, useState } = React;
  const { ConfigProvider, Popconfirm, Popover, Select, Tabs, Tooltip } = antd;
  const items = Array.from({ length: 8 }, (_, index) => ({
    key: String(index), label: 'Overflowing tab ' + index, children: 'Content ' + index
  }));
  const actions = profile === 'tabs-chain'
    ? ['portaled', 'prevent', 'stop', 'replace', 'stop-at-inner', 'remove']
    : ['portaled', 'prevent', 'stop', 'replace', 'remove'];
  const options = [{ value: 'alpha', label: 'Alpha' }];

  /** Gives the nested list and card a container outside the owning popup. */
  function getPopupContainer(trigger) {
    return trigger.ownerDocument.body;
  }

  /** Leaves the event log mounted when the owning component closes or unmounts. */
  function Fixture() {
    const [events, setEvents] = useState([]);
    const [mounted, setMounted] = useState(true);
    const [revision, setRevision] = useState(0);

    /** Retains event order across synchronous owner changes. */
    function append(entry) {
      setEvents(previous => [...previous, entry]);
    }

    /** Alters the next handler or stops the current click from bubbling to the owner. */
    function onContent(action, event) {
      append(['content', action]);
      if (action === 'prevent') event.preventDefault();
      if (action === 'stop') event.stopPropagation();
      if (action === 'replace' || action === 'replace-direct') {
        ReactDOM.flushSync(() => setRevision(previous => previous + 1));
      }
      if (action === 'remove') ReactDOM.flushSync(() => setMounted(false));
    }

    /** Supplies a real button for both direct and nested cases. */
    function button(action) {
      return h('button', { key: action, type: 'button', onClick: event => onContent(action, event) },
        action);
    }

    /** Extends the native list with the controls used to observe the owner. */
    function nestedContent(origin) {
      return h('div', null, origin, actions.map(button));
    }

    /** Direct controls remain in the owner; the Select controls use a different portal. */
    function content() {
      return h('div', null, button('direct'), button('replace-direct'), h(Select, {
        open: true, virtual: false, options, popupRender: nestedContent, getPopupContainer,
        style: { width: 180 }, 'aria-label': 'Owned choice'
      }));
    }

    /** Keeps the terminating callback on the React owner surface. */
    function onPopupClick(event) {
      append(readClick('owner-' + revision, event.nativeEvent, event.currentTarget));
    }

    /** Can consume a click at the middle of the chain. */
    function onInnerClick(event) {
      append(readClick('inner', event.nativeEvent, event.currentTarget));
      if (event.target.textContent === 'stop-at-inner') event.stopPropagation();
    }

    /** Adds an intermediate portaled Popover for inside-out ordering. */
    function chain() {
      return h(Popover, {
        open: true, trigger: [], rootClassName: 'owned-click-inner', content: content(),
        getPopupContainer, onPopupClick: onInnerClick
      }, h('button', { type: 'button' }, 'Inner overlay'));
    }

    /** Picks a public provider or delegate without replacing its own popup implementation. */
    function renderOwner() {
      if (profile === 'tabs' || profile === 'tabs-chain') {
        return h(Tabs, {
          items, style: { width: 260 }, more: {
            icon: 'More ' + revision, visible: true, trigger: ['click'],
            overlayClassName: 'owned-click-owner', onOverlayClick: onPopupClick,
            popupRender: profile === 'tabs-chain' ? chain : content
          }
        });
      }

      const popup = { open: true, trigger: [], rootClassName: 'owned-click-owner', onPopupClick };
      if (profile === 'popover') {
        return h(Popover, { ...popup, content: content() }, h('button', null, 'Popover'));
      }
      if (profile === 'popconfirm' || profile === 'shared-popconfirm') {
        const unique = profile === 'shared-popconfirm';
        const confirm = h(Popconfirm, { ...popup, unique, title: 'Proceed', description: content() },
          h('button', null, 'Confirmation'));
        return unique ? h(Tooltip.UniqueProvider, null, confirm) : confirm;
      }
      return h(Tooltip, { ...popup, title: content() }, h('button', null, 'Tooltip'));
    }

    return h(ConfigProvider, { theme: { token: { motion: false } } },
      mounted && h('div', { style: { margin: 140 } }, renderOwner()),
      h('output', { id: 'owned-click-events', hidden: true }, JSON.stringify(events))
    );
  }

  const root = ReactDOM.createRoot(document.getElementById('root'));
  ReactDOM.flushSync(() => root.render(h(Fixture)));
}

/** Creates a fresh page for every profile so both passes start from the same state. */
async function capture(browser, scripts, profiles) {
  const cases = {};
  for (const profile of profiles) {
    const page = await browser.newPage({
      viewport, locale, timezoneId: timeZone, reducedMotion: 'reduce'
    });
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['error', 'warning'].includes(message.type())) errors.push(message.text());
    });

    try {
      await page.setContent('<main id="root"></main>');
      for (const content of scripts) await page.addScriptTag({ content });
      assert.equal(await page.evaluate(() => antd.version), version);
      await page.addScriptTag({ content: `const readClick = ${readOwnedPopupClick};
        (${mountFixture})(${JSON.stringify(profile)});` });
      cases[profile] = await observeOwnedPopupClicks(page, profile);
      assert.deepEqual(errors, [], profile);
    }
    finally {
      await page.close();
    }
  }
  return cases;
}

const [output, ...selected] = process.argv.slice(2);
assert.ok(output, 'Pass the reference output path');
const profiles = selected.length ? selected : ownedPopupClickProfiles;
assert.ok(profiles.every(profile => ownedPopupClickProfiles.includes(profile)));
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const cases = await capture(browser, scripts, profiles);
  assert.deepEqual(await capture(browser, scripts, profiles), cases);
  const reference = { version, revision, archives, dayjs, viewport, locale, timeZone,
    browser: browser.version(), repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
