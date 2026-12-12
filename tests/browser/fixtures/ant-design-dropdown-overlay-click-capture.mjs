// Records clicks through the independently verified Ant Design React UMD.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import {
  observeOverlayClicks, overlayClickProfiles, readOverlayClick
} from '../dropdown/dropdown-overlay-click-driver.ts';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';

const { version, revision, archives, dayjs, locale, timeZone } = antDesignReactReference;
const viewport = { width: 1100, height: 720 };

/** Mounts controlled Dropdowns and logs the public events, including during synchronous changes. */
function mountFixture(profile) {
  const { createElement: h, useState } = React;
  const { ConfigProvider, Dropdown, Popover, Select, Tooltip } = antd;
  const isCommand = profile.startsWith('command');
  const isNested = profile.startsWith('nested');
  const items = [{ key: 'run', label: 'Run command' }];
  const options = [{ value: 'a', label: 'Choose Alpha' }];

  /** Sends the child list and the inner Dropdown to a separate DOM subtree. */
  function getPopupContainer(trigger) {
    return trigger.ownerDocument.body;
  }

  /** Keeps the public log mounted while the Dropdown may close or be removed. */
  function Fixture() {
    const [events, setEvents] = useState([]);
    const [mounted, setMounted] = useState(true);
    const [open, setOpen] = useState(true);
    const [updated, setUpdated] = useState(false);

    /** Preserves the event observed during a synchronous owner change. */
    function record(entry) {
      setEvents(previous => [...previous, entry]);
    }

    /** Performs the requested native cancellation or changes the owning component. */
    function onContent(action, event) {
      record(['content', action]);
      if (action === 'prevent') event.preventDefault();
      if (action === 'stop') event.stopPropagation();
      if (action === 'replace') ReactDOM.flushSync(() => setUpdated(true));
      if (action === 'remove') ReactDOM.flushSync(() => setMounted(false));
    }

    /** Changes the owner before the Menu command reaches the Dropdown wrapper. */
    function onCommand({ key }) {
      record(['command', key]);
      ReactDOM.flushSync(() => {
        if (profile === 'command-removed') setMounted(false);
        else setUpdated(true);
      });
    }

    /** Applies an actual request from the menu, while ordinary click content stays open. */
    function onOpenChange(next, { source }) {
      record(['request', next, source]);
      if (source === 'menu') setOpen(next);
    }

    /** Observes the order of completion after the Menu command. */
    function afterOpenChange(next) {
      record(['visible', next]);
    }

    /** Reads the logical currentTarget and native MouseEvent together. */
    function onOverlayClick(event) {
      const listener = updated ? 'updated' : 'initial';
      record(readClick(listener, event.nativeEvent, event.currentTarget));
    }

    /** Lets the inner Dropdown stop propagation to its enclosing Dropdown. */
    function onInnerClick(event) {
      record(readClick('inner', event.nativeEvent, event.currentTarget));
      if (profile === 'nested-stop') event.stopPropagation();
    }

    /** A child's own surface listener can stop the enclosing click. */
    function onPopupClick(event) {
      const action = event.target.textContent;
      record(['popup', action]);
      if (action === 'Stop at popup') event.stopPropagation();
    }

    /** Popover and Tooltip share the two probe buttons. */
    function clickingPanel() {
      return h('div', null, h('button', { type: 'button' }, 'Continue'),
        h('button', { type: 'button' }, 'Stop at popup'));
    }

    /** A selectable list keeps a real second portal alive while the parent is open. */
    function selectPanel() {
      return h(Select, {
        open: true, virtual: false, options, getPopupContainer,
        style: { width: 160 }, 'aria-label': 'Portaled choice',
        onChange: value => record(['select', value])
      });
    }

    /** Composes either plain DOM content or a doubly portaled Dropdown and Select. */
    function popupRender() {
      if (profile === 'local') {
        const actions = ['passive', 'prevent', 'stop', 'replace', 'remove'];
        const style = {
          background: 'white',
          padding: 8
        };
        return h('div', { style }, actions.map(action =>
          h('button', { key: action, type: 'button', onClick: event => onContent(action, event) },
            action)
        ));
      }

      if (profile === 'portaled-popover' || profile === 'portaled-tooltip') {
        const popover = profile === 'portaled-popover';
        const component = popover ? Popover : Tooltip;
        const panel = popover ? { content: clickingPanel } : { title: clickingPanel };
        const name = popover ? 'Popover' : 'Tooltip';
        return h(component, {
          ...panel, open: true, onPopupClick, getPopupContainer,
          rootClassName: `overlay-click-${name.toLowerCase()}`
        }, h('button', { type: 'button' }, name));
      }

      return isNested ? h(Dropdown, {
        open: true, trigger: ['click'], rootClassName: 'overlay-click-inner',
        popupRender: selectPanel, getPopupContainer, onOverlayClick: onInnerClick
      }, h('button', { type: 'button' }, 'Inner')) : selectPanel();
    }

    return h(ConfigProvider, { theme: { token: { motion: false } } },
      mounted && h('div', { style: { margin: 120 } }, h(Dropdown, {
        open, trigger: ['click'], rootClassName: 'overlay-click-outer', destroyOnHidden: true,
        menu: isCommand ? { items, onClick: onCommand } : undefined,
        popupRender: isCommand ? undefined : popupRender,
        onOpenChange, afterOpenChange: isCommand ? afterOpenChange : undefined, onOverlayClick
      }, h('button', { type: 'button' }, 'Outer'))),
      h('output', { id: 'overlay-click-events', hidden: true }, JSON.stringify(events))
    );
  }

  const root = ReactDOM.createRoot(document.getElementById('root'));
  ReactDOM.flushSync(() => root.render(h(Fixture)));
}

/** Reopens a clean page for every profile and rejects browser warnings. */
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
      await page.addScriptTag({ content: `const readClick = ${readOverlayClick};
        (${mountFixture})(${JSON.stringify(profile)});` });
      cases[profile] = await observeOverlayClicks(page, profile);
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
const profiles = selected.length ? selected : overlayClickProfiles;
assert.ok(profiles.every(profile => overlayClickProfiles.includes(profile)));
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
