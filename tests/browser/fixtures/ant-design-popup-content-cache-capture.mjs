// Measures retained content and forced mounting using the official Ant Design React UMD.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import {
  getPopupCacheOptions, observePopupContentCache, popupCacheCases
} from '../popup/popup-content-cache-driver.ts';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';

const { version, revision, archives, dayjs, locale, timeZone } = antDesignReactReference;
const viewport = { width: 950, height: 700 };

/** Mounts the owning component with its own state and a separate portal outlet. */
function mountFixture(profile, options) {
  const { createElement: h, useState } = React;
  const { ConfigProvider, Dropdown, Tabs } = antd;
  const actions = ['edit', 'open', 'close', 'close-edit', 'replace', 'fresh', 'cached', 'force', 'unforce'];

  /** Uses a stable DOM node for the portal before first open and throughout retention. */
  function getPopupContainer(trigger) {
    return trigger.ownerDocument.getElementById('cache-probe-portal');
  }

  /** Reconciles revised authored content without keying its draft input by revision. */
  function Fixture() {
    const [open, setOpen] = useState(false);
    const [forceRender, setForce] = useState(options.forceRender);
    const [fresh, setFresh] = useState(undefined);
    const [revision, setRevision] = useState(0);
    const [replaced, setReplaced] = useState(false);

    /** Changes the bound owner fields together for the close-and-edit case. */
    function update(action) {
      switch (action) {
        case 'edit':
          setRevision(previous => previous + 1);
          break;
        case 'open':
          setOpen(true);
          break;
        case 'close':
          setOpen(false);
          break;
        case 'close-edit':
          setRevision(previous => previous + 1);
          setOpen(false);
          break;
        case 'replace':
          setReplaced(true);
          break;
        case 'fresh':
          setFresh(true);
          break;
        case 'cached':
          setFresh(false);
          break;
        case 'force':
          setForce(true);
          break;
        case 'unforce':
          setForce(false);
          break;
      }
    }

    /** Keeps label widths stable so refresh measurements do not change the overflow population. */
    function label(index) {
      return h('span', { className: 'cache-probe-label' }, 'Option ' + index + ' / ' + revision);
    }

    /** The same editor and body structure can be reconciled across producer updates. */
    function body(text) {
      return h(React.Fragment, null,
        h('input', { 'aria-label': 'Cache draft', defaultValue: 'Initial draft' }), text);
    }

    /** Supplies current output before rc-trigger decides whether to update the child. */
    function popupRender() {
      const name = replaced ? 'second' : 'first';
      return body(name + ':' + revision);
    }

    /** Overrides the standard Tabs menu without a producer revision. */
    function overlay() {
      return body(replaced ? 'second' : 'first');
    }

    const popup = {
      forceRender, fresh, getPopupContainer, trigger: [],
      popupRender: profile.body === 'producer' ? popupRender : undefined
    };
    const items = Array.from({ length: 8 }, (_, index) => ({ key: String(index), label: label(index) }));
    const menu = { items: [{ key: 'action', label: label(0) }] };
    const widget = profile.widget === 'tabs'
      ? h(Tabs, { items, style: { width: 180 }, more: {
        ...popup, visible: open, overlayClassName: 'cache-probe-panel', autoDestroy: options.destroy,
        ...(profile.body === 'overlay' ? { overlay } : {})
      } })
      : h(Dropdown, {
        ...popup, open, rootClassName: 'cache-probe-panel', destroyOnHidden: options.destroy,
        menu: profile.body === 'menu' ? menu : undefined
      }, h('button', { type: 'button' }, 'Dropdown'));

    return h(ConfigProvider, { theme: { token: { motion: false } } },
      h('div', { id: 'cache-probe-portal' }),
      actions.map(action => h('button', { key: action, type: 'button',
        id: 'cache-action-' + action, onClick: () => update(action) }, action)),
      h('div', { style: { margin: 120 } }, widget)
    );
  }

  const root = ReactDOM.createRoot(document.getElementById('root'));
  ReactDOM.flushSync(() => root.render(h(Fixture)));
}

/** Loads independent releases and starts each profile in a fresh browser page. */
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
      await page.addScriptTag({ content: `(${mountFixture})(${JSON.stringify(profile)},
        ${JSON.stringify(getPopupCacheOptions(profile))});` });
      cases[profile.id] = await observePopupContentCache(page, profile);
      assert.deepEqual(errors, [], profile.id);
    }
    finally {
      await page.close();
    }
  }
  return cases;
}

const [output, ...selected] = process.argv.slice(2);
assert.ok(output, 'Pass the reference output path');
const profiles = selected.length
  ? popupCacheCases.filter(profile => selected.includes(profile.id)) : popupCacheCases;
assert.equal(profiles.length, selected.length || popupCacheCases.length);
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
