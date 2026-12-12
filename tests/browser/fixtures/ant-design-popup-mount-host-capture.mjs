// Records the host and native form owner seen by React content during its layout effect.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';

const viewport = { width: 1150, height: 850 };
const families = [
  'popover', 'dropdown', 'select', 'select-root', 'auto-complete', 'tree-select', 'tree-select-root',
  'cascader', 'cascader-trigger', 'tooltip', 'tooltip-unique'
];
const forcedFamilies = new Set(['popover', 'dropdown', 'tooltip']);
const profiles = families.flatMap(family => {
  const starts = forcedFamilies.has(family) ? ['open', 'requested', 'forced'] : ['open', 'requested'];
  return starts.map(start => ({ family, start }));
});
profiles.push(
  ...['open', 'requested', 'forced', 'forced-zero'].map(start => ({ family: 'menu', start })),
  ...['ready', 'requested', 'zero', 'zero-ready'].map(start => ({ family: 'mentions', start }))
);
for (const [family, extra] of [
  ['color-picker', []], ['tour', ['inline']], ['tabs-more', ['forced', 'forced-zero']]
]) {
  profiles.push(...['open', 'ready', 'requested', 'default', ...extra].map(start => ({ family, start })));
}
for (const family of ['color-picker', 'tour', 'tabs-more']) {
  profiles.push({ family, start: 'bound-open' }, { family, start: 'bound-requested' });
}
for (const family of ['message', 'notification']) {
  for (const start of ['open', 'ready', 'requested', 'bound-open', 'bound-requested',
    'provider-requested', 'fallback-requested', 'body-fallback']) {
    profiles.push({ family, start });
  }
}
for (const family of ['modal', 'drawer', 'image', 'image-group']) {
  const dialogStarts = {
    getter: ['open', 'ready', 'requested', 'inline'],
    provider: ['open', 'ready', 'requested'],
    selector: ['open', 'ready', 'before-requested', 'body-fallback'],
    nullable: ['open', 'requested'],
    bound: ['open', 'requested']
  };
  for (const [selection, starts] of Object.entries(dialogStarts)) {
    profiles.push(...starts.map(start => ({ family, start, selection })));
  }
  if (family === 'modal' || family === 'drawer') {
    profiles.push({ family, start: 'forced', selection: 'getter' });
  }
}

/** Renders a verified React release and exposes the same host and unmount actions as the fixture. */
async function mount(page, scripts, profile) {
  await page.setContent('<!doctype html><main style="margin: 100px"></main>');
  for (const content of scripts) await page.addScriptTag({ content });

  const version = await page.evaluate(({ family, start, selection }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useLayoutEffect, useRef, useState } = React;
    const theme = { token: { motion: false } };
    const options = [{ key: 'one', value: 'one', label: 'One' }];
    const dialog = ['modal', 'drawer', 'image', 'image-group'].includes(family);

    function lookup(anchor) {
      if (!anchor && family !== 'tour') throw new Error('Missing popup trigger');
      if (family === 'cascader-trigger' || family === 'tree-select-root') {
        if (anchor?.id !== 'mount-trigger') throw new Error('Expected the authored popup trigger');
      }
      const ownerDocument = anchor?.ownerDocument ?? document;
      return ownerDocument.getElementById('mount-destination') ?? ownerDocument.body;
    }

    function lookupDocument() {
      return document.getElementById('mount-destination') ?? document.body;
    }

    function Content() {
      const ref = useRef();
      useLayoutEffect(() => {
        const node = ref.current;
        const log = node.ownerDocument.getElementById('mount-log');
        const host = node.closest('[data-mount-host]')?.id
          ?? (node.closest('#mount-source-form') ? 'inline'
            : dialog && !node.isConnected ? 'detached' : 'body');
        const form = node.form?.id ?? null;
        const previous = JSON.parse(log.textContent);
        log.textContent = JSON.stringify([...previous, { host, form }]);
        return () => { log.dataset.releases = String(Number(log.dataset.releases) + 1); };
      }, []);
      return h('input', { id: 'mount-draft', 'aria-label': 'Popup draft', defaultValue: 'Initial draft', ref });
    }

    /** Publishes through the actual hook holder after its ref is connected. */
    function Notice({ getContainer, initiallyOpen, register }) {
      const [api, holder] = family === 'message'
        ? antd.message.useMessage({ getContainer })
        : antd.notification.useNotification({ getContainer });

      useLayoutEffect(() => {
        function publish() {
          const options = { key: 'mount', duration: 0 };
          if (family === 'message') api.open({ ...options, content: h(Content) });
          else api.open({ ...options, title: 'Notice', description: h(Content) });
        }

        register.current = publish;
        if (initiallyOpen) publish();
      }, [api, initiallyOpen, register]);

      return holder;
    }

    function Owner() {
      const [open, setOpen] = useState(
        start === 'open' || start === 'default' || start === 'inline' || start === 'bound-open'
      );
      const [active, setActive] = useState(true);
      const destination = useRef();
      const notice = useRef();
      const lookupBound = React.useCallback(anchor => destination.current
        ?? anchor?.ownerDocument.body ?? document.body, []);
      const forceRender = start === 'forced' || start === 'forced-zero';
      const hostPresent = forceRender || start === 'ready' || start === 'zero-ready'
        || open && start !== 'default' && start !== 'inline' && start !== 'body-fallback';
      const hostBefore = start === 'before-requested';
      const zeroArity = start === 'forced-zero' || start === 'zero' || start === 'zero-ready';
      const bound = start === 'bound-open' || start === 'bound-requested';
      const lookupHost = bound ? lookupBound : lookup;
      const popupHostGetter = start === 'default' ? undefined : zeroArity ? lookupDocument : lookupHost;
      const anchor = h('button', { id: 'mount-trigger', type: 'button' }, 'Popup trigger');
      let getPopupContainer = family === 'popover' ? lookup : undefined;
      let control;
      if (family === 'popover') {
        control = h(antd.Popover, {
          open, trigger: ['click'], forceRender, destroyOnHidden: start === 'requested', content: h(Content)
        }, anchor);
      }
      else if (family === 'dropdown') {
        control = h(antd.Dropdown, {
          open, getPopupContainer: lookup, trigger: ['click'], forceRender, mask: start === 'open',
          menu: { items: options }, popupRender: () => h(Content)
        }, anchor);
      }
      else if (family === 'auto-complete') {
        control = h(antd.AutoComplete, { open, getPopupContainer: lookup, options,
          popupRender: () => h(Content) });
      }
      else if (family === 'tree-select' || family === 'tree-select-root') {
        control = h(antd.TreeSelect, { open, getPopupContainer: lookup,
          treeData: [{ value: 'one', title: 'One' }], popupRender: () => h(Content),
          components: family === 'tree-select-root' ? { root: anchor } : undefined });
      }
      else if (family === 'cascader' || family === 'cascader-trigger') {
        control = h(antd.Cascader, { open, getPopupContainer: lookup, options,
          popupRender: () => h(Content) }, family === 'cascader-trigger' ? anchor : undefined);
      }
      else if (family === 'tooltip' || family === 'tooltip-unique') {
        const tooltip = h(antd.Tooltip, { open, trigger: ['click'], getPopupContainer: lookup,
          forceRender, destroyOnHidden: start === 'requested', title: h(Content) }, anchor);
        control = family === 'tooltip-unique' ? h(antd.Tooltip.UniqueProvider, null, tooltip) : tooltip;
      }
      else if (family === 'menu') {
        const items = [{ key: 'branch', label: 'Branch', children: [{ key: 'one', label: 'One' }] }];
        control = h(antd.Menu, { mode: 'vertical', items, openKeys: open ? ['branch'] : [],
          forceSubMenuRender: forceRender, getPopupContainer: popupHostGetter, popupRender: () => h(Content) });
      }
      else if (family === 'mentions') {
        control = h(antd.Mentions, { options, getPopupContainer: popupHostGetter,
          popupRender: () => h(Content), onSearch: () => setOpen(true) });
      }
      else if (family === 'color-picker') {
        control = h(antd.ColorPicker, { open, getPopupContainer: popupHostGetter,
          panelRender: () => h(Content) });
      }
      else if (family === 'tour') {
        control = h(React.Fragment, null, anchor, h(antd.Tour, {
          open, mask: false, scrollIntoViewOptions: false,
          getPopupContainer: start === 'inline' ? false : popupHostGetter,
          steps: [{ target: () => document.getElementById('mount-trigger'), title: 'Tour step',
            description: h(Content) }]
        }));
      }
      else if (family === 'tabs-more') {
        const items = Array.from({ length: 10 }, (_, index) => ({
          key: String(index), label: `Section ${index}`, children: `Pane ${index}`
        }));
        control = h('div', { style: { width: 240 } }, h(antd.Tabs, { items, tabBarGutter: 0,
          more: { visible: open, forceRender, getPopupContainer: popupHostGetter,
            popupRender: () => h(Content) } }));
      }
      else if (family === 'message' || family === 'notification') {
        function lookupNotice(...args) {
          if (args.length) throw new Error('Notice getters must receive no arguments');
          return bound ? destination.current : document.getElementById('mount-destination');
        }

        function emptyHost(...args) {
          if (args.length) throw new Error('Notice getters must receive no arguments');
          return null;
        }

        const fromProvider = start === 'provider-requested';
        const fallback = start === 'fallback-requested';
        const getContainer = fromProvider ? undefined
          : fallback || start === 'body-fallback' ? emptyHost : lookupNotice;
        if (fromProvider || fallback) getPopupContainer = lookupNotice;
        control = h(Notice, { getContainer, initiallyOpen: start === 'open' || start === 'bound-open',
          register: notice });
      }
      else if (dialog) {
        /** Reads the selected destination in the phase when React actually invokes its getter. */
        function lookupDialog(...args) {
          const drawerProvider = family === 'drawer' && selection === 'provider';
          if (args.length !== Number(drawerProvider) || drawerProvider && args[0] !== document.body) {
            throw new Error('Unexpected dialog container argument');
          }

          if (selection === 'bound') return destination.current;
          const host = document.getElementById('mount-destination');
          return selection === 'nullable' ? host : host ?? document.body;
        }

        let getContainer = lookupDialog;
        if (start === 'inline') getContainer = false;
        else if (selection === 'selector') getContainer = '#mount-destination';
        else if (selection === 'provider') {
          getContainer = undefined;
          getPopupContainer = lookupDialog;
        }

        if (family === 'modal' || family === 'drawer') {
          const Dialog = family === 'modal' ? antd.Modal : antd.Drawer;
          control = h(Dialog, { open, forceRender, getContainer, title: 'Mount dialog' }, h(Content));
        }
        else {
          const image = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="40" height="40"/%3E';
          const preview = { open, getContainer, imageRender: () => h(Content) };
          control = family === 'image' ? h(antd.Image, { src: image, alt: 'Mount image', preview })
            : h(antd.Image.PreviewGroup, { items: [image], preview });
        }
      }
      else {
        const components = family === 'select-root'
          ? { root: h('div', { style: { width: 180, height: 32 } }) } : undefined;
        control = h(antd.Select, { open, getPopupContainer: lookup, options, components,
          popupRender: () => h(Content) });
      }

      function show() {
        setOpen(true);
        notice.current?.();
      }

      const host = hostPresent && h('div', {
        id: 'mount-destination', 'data-mount-host': '', ref: destination
      });
      return h(React.Fragment, null,
        h('output', { id: 'mount-log', 'data-releases': '0' }, '[]'),
        h('button', { id: 'mount-open', type: 'button', onClick: show }, 'Open popup'),
        h('button', { id: 'mount-remove', type: 'button', onClick: () => setActive(false) }, 'Remove popup'),
        h(antd.ConfigProvider, { theme, getPopupContainer },
          hostBefore && host,
          h('form', { id: 'mount-source-form' }, active ? control : null),
          !hostBefore && host));
    }

    const root = ReactDOM.createRoot(document.querySelector('main'));
    ReactDOM.flushSync(() => root.render(h(Owner)));
    return antd.version;
  }, profile);
  assert.equal(version, antDesignReactReference.version);
}

/** Keeps mount and removal measurements separate from the final location of the visible panel. */
async function capture(browser, scripts, profile) {
  const page = await browser.newPage({ viewport, reducedMotion: 'reduce',
    locale: antDesignReactReference.locale, timezoneId: antDesignReactReference.timeZone });
  const diagnostics = [];
  page.on('pageerror', error => diagnostics.push(error.message));
  page.on('console', message => {
    if (['error', 'warning'].includes(message.type())) diagnostics.push(message.text());
  });
  try {
    await mount(page, scripts, profile);
    const field = page.locator('#mount-draft');
    const log = page.locator('#mount-log');
    if (profile.family === 'mentions') {
      assert.equal(await field.count(), 0);
      await page.locator('textarea').pressSequentially('@o');
    }
    else if (profile.start.endsWith('requested') || ['ready', 'body-fallback'].includes(profile.start)) {
      assert.equal(await field.count(), 0);
      await page.locator('#mount-open').evaluate(button => button.click());
    }

    let destination = page.locator('#mount-destination #mount-draft');
    if (profile.family === 'tooltip-unique') destination = field;
    else if (profile.start === 'default' || profile.start === 'body-fallback') {
      destination = page.locator('body > :not(main) #mount-draft');
    }
    else if (profile.start === 'inline') destination = page.locator('#mount-source-form #mount-draft');
    const forced = profile.start === 'forced' || profile.start === 'forced-zero';
    await destination.waitFor({ state: forced ? 'attached' : 'visible' });
    if (forced) assert.equal(await destination.isVisible(), false);
    const mounts = JSON.parse(await log.textContent());
    const releasesWhileMounted = Number(await log.getAttribute('data-releases'));
    await page.locator('#mount-remove').evaluate(button => button.click());
    await field.waitFor({ state: 'detached' });
    const releasesAfterRemoval = Number(await log.getAttribute('data-releases'));
    assert.ok(mounts.length);
    assert.deepEqual(diagnostics, []);
    return { ...profile, mounts, releasesWhileMounted, releasesAfterRemoval };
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
  const cases = [];
  for (const profile of profiles) {
    const sample = await capture(browser, scripts, profile);
    assert.deepEqual(await capture(browser, scripts, profile), sample);
    cases.push(sample);
  }
  const reference = { ...antDesignReactReference, browser: browser.version(), viewport, repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
