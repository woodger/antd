// Records the host and native form owner seen by React content during its layout effect.
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';

const viewport = { width: 1150, height: 850 };
const profiles = ['popover', 'dropdown', 'select', 'select-root'].flatMap(family => {
  const starts = family === 'popover' || family === 'dropdown' ? ['open', 'requested', 'forced']
    : ['open', 'requested'];
  return starts.map(start => ({ family, start }));
});

/** Renders a verified React release and exposes the same host and unmount actions as the fixture. */
async function mount(page, scripts, profile) {
  await page.setContent('<!doctype html><main style="margin: 100px"></main>');
  for (const content of scripts) await page.addScriptTag({ content });

  const version = await page.evaluate(({ family, start }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useLayoutEffect, useRef, useState } = React;
    const theme = { token: { motion: false } };
    const options = [{ key: 'one', value: 'one', label: 'One' }];

    function lookup(anchor) {
      const document = anchor.ownerDocument;
      return document.getElementById('mount-destination') ?? document.body;
    }

    function Content() {
      const ref = useRef();
      useLayoutEffect(() => {
        const node = ref.current;
        const log = node.ownerDocument.getElementById('mount-log');
        const host = node.closest('[data-mount-host]')?.id ?? 'inline';
        const form = node.form?.id ?? null;
        const previous = JSON.parse(log.textContent);
        log.textContent = JSON.stringify([...previous, { host, form }]);
        return () => { log.dataset.releases = String(Number(log.dataset.releases) + 1); };
      }, []);
      return h('input', { id: 'mount-draft', 'aria-label': 'Popup draft', defaultValue: 'Initial draft', ref });
    }

    function Owner() {
      const [open, setOpen] = useState(start === 'open');
      const [active, setActive] = useState(true);
      const forceRender = start === 'forced';
      const anchor = h('button', { type: 'button' }, 'Popup trigger');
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
      else {
        const components = family === 'select-root'
          ? { root: h('div', { style: { width: 180, height: 32 } }) } : undefined;
        control = h(antd.Select, { open, getPopupContainer: lookup, options, components,
          popupRender: () => h(Content) });
      }

      return h(React.Fragment, null,
        h('output', { id: 'mount-log', 'data-releases': '0' }, '[]'),
        h('button', { id: 'mount-open', type: 'button', onClick: () => setOpen(true) }, 'Open popup'),
        h('button', { id: 'mount-remove', type: 'button', onClick: () => setActive(false) }, 'Remove popup'),
        h(antd.ConfigProvider, { theme, getPopupContainer: family === 'popover' ? lookup : undefined },
          h('form', { id: 'mount-source-form' }, active ? control : null),
          (open || forceRender) && h('div', { id: 'mount-destination', 'data-mount-host': '' })));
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
    if (profile.start === 'requested') {
      assert.equal(await field.count(), 0);
      await page.locator('#mount-open').evaluate(button => button.click());
    }

    const destination = page.locator('#mount-destination #mount-draft');
    await destination.waitFor({ state: profile.start === 'forced' ? 'attached' : 'visible' });
    if (profile.start === 'forced') assert.equal(await destination.isVisible(), false);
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
