// Captures the eight delegated trigger events from the pinned React bundle.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  observePopupTriggerEvents, popupTriggerEventProfiles
} from '../popup/popup-trigger-events-driver.ts';

const { version, revision, archives, dayjs, locale, timeZone } = antDesignReactReference;
const viewport = { width: 960, height: 720 };

/** Mounts the same authored DOM and owner updates through the published React components. */
function mountFixture(profile) {
  const { createElement: h, useState } = React;
  const { ConfigProvider, Tooltip, Popover, Popconfirm, Dropdown, Typography } = antd;
  const actions = profile === 'remove' ? ['click'] : ['click', 'focus', 'contextMenu'];

  /** Preserves the event journal even when the component is removed in a visibility request. */
  function Owner() {
    const [events, setEvents] = useState([]);
    const [open, setOpen] = useState(false);
    const [mounted, setMounted] = useState(true);
    const [replacement, setReplacement] = useState(false);

    /** Keeps records from the same dispatch in the order in which they arrive. */
    function record(entry) {
      setEvents(previous => [...previous, entry]);
    }

    /** Reads currentTarget synchronously while React is invoking the callback. */
    function eventHandlers(owner) {
      const names = {
        onMouseEnter: 'enter', onMouseLeave: 'leave', onMouseDown: 'down',
        onClick: 'click', onContextMenu: 'context', onTouchStart: 'touch',
        onFocus: 'focus', onBlur: 'blur'
      };
      return Object.fromEntries(Object.entries(names).map(([prop, name]) => [prop, event => {
        if (owner === 'child' && name === 'click' && event.target.id === 'trigger-events-secondary') {
          event.preventDefault();
        }
        const native = name === 'focus' || name === 'blur' ? FocusEvent
          : name === 'touch' ? TouchEvent : MouseEvent;
        const target = event.currentTarget;
        record([owner, name, event.target.id, target.id, event.defaultPrevented,
          target.isConnected, event.nativeEvent instanceof native]);
      }]));
    }

    /** Replaces the owner configuration during an immediate trigger callback. */
    function request(owner, next) {
      record([owner, 'request', next]);
      if (!['replace', 'remove', 'anchor-replace', 'context-replace'].includes(profile)) return;
      ReactDOM.flushSync(() => {
        if (profile === 'remove') setMounted(false);
        else setReplacement(true);
      });
    }

    /** Gives the trigger separate callbacks from the panel. */
    function options(owner, visible = false) {
      const listener = replacement ? 'next' : owner;
      return {
        ...eventHandlers(listener), open: visible,
        onOpenChange: next => request(owner, next)
      };
    }

    const changedAnchor = profile === 'anchor-replace' && replacement;
    const buttonProps = changedAnchor ? { href: '#replacement' } : { type: 'button' };
    const label = [
      h('span', { key: 'first', id: 'trigger-events-primary' }, 'Trigger'),
      h('span', { key: 'second', id: 'trigger-events-secondary' }, 'Cancel')
    ];
    const button = h(changedAnchor ? 'a' : 'button', {
      ...buttonProps, id: 'trigger-events-button', ...eventHandlers('child')
    }, label);
    const panel = () => h('button', { id: 'trigger-events-panel', type: 'button' }, 'Popup action');
    let content;

    if (['dropdown', 'nested', 'context-replace'].includes(profile)) {
      const dropdown = h(Dropdown, {
        ...options(profile === 'nested' ? 'inner' : 'owner', open),
        trigger: ['click', 'contextMenu'], showAction: actions, hideAction: actions,
        mask: profile === 'nested',
        popupRender: panel, onOverlayClick: () => record(['inner', 'panel'])
      }, button);
      content = profile === 'nested'
        ? h(Tooltip, { ...options('outer'), trigger: actions, title: 'Outer' }, dropdown) : dropdown;
    }
    else if (profile === 'typography') {
      const tooltip = { ...options('owner'), title: 'Text hint', trigger: actions };
      content = h(Typography.Text, {
        id: 'trigger-events-button', tabIndex: 0, style: { display: 'inline-block', width: 150 },
        ellipsis: { tooltip }
      }, label, 'Extra text to activate ellipsis');
    }
    else {
      const Component = profile === 'popover' ? Popover : profile === 'popconfirm' ? Popconfirm : Tooltip;
      content = h(Component, { ...options('owner'), trigger: actions, title: 'Popup' }, button);
    }

    return h(ConfigProvider, { theme: { token: { motion: false } } },
      h('button', { id: 'trigger-events-outside', type: 'button' }, 'Outside'),
      h('button', { id: 'trigger-events-open', type: 'button', onClick: () => setOpen(true) }, 'Open'),
      mounted && h('div', { style: { margin: 120 } }, content),
      h('output', { id: 'trigger-events-output', hidden: true }, JSON.stringify(events))
    );
  }

  const root = ReactDOM.createRoot(document.getElementById('root'));
  ReactDOM.flushSync(() => root.render(h(Owner)));
}

/** Runs the verified source in a fresh page for each ownership scenario. */
async function capture(browser, scripts, profiles) {
  const cases = {};
  for (const profile of profiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId: timeZone });
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', entry => {
      if (['warning', 'error'].includes(entry.type())) errors.push(entry.text());
    });
    try {
      await page.setContent('<main id="root"></main>');
      for (const content of scripts) await page.addScriptTag({ content });
      assert.equal(await page.evaluate(() => antd.version), version);
      await page.addStyleTag({ content: '#trigger-events-button span + span { margin-left: 8px; }' });
      await page.addScriptTag({ content: `(${mountFixture})(${JSON.stringify(profile)});` });
      cases[profile] = await observePopupTriggerEvents(page, profile);
      assert.deepEqual(errors, [], profile);
    }
    finally {
      await page.close();
    }
  }
  return cases;
}

const [path, ...profiles] = process.argv.slice(2);
assert.ok(path, 'Pass the output path');
const selected = profiles.length ? profiles : popupTriggerEventProfiles;
assert.ok(selected.every(profile => popupTriggerEventProfiles.includes(profile)));
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const cases = await capture(browser, scripts, selected);
  assert.deepEqual(await capture(browser, scripts, selected), cases);
  const reference = {
    version, revision, archives, dayjs, viewport, locale, timeZone, browser: browser.version(), repeat: 2
  };
  writeFileSync(path, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
