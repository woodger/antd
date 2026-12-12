// Records Menu disclosure across mode and Sider changes in the official browser build.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  menuModeInitial, menuModeItems, menuModeProfiles, menuModeViewport, performMenuModeStep,
  readMenuMode, readMenuModeFrame, settleMenuMode, trackMenuModePopups
} from './menu-mode-cases.ts';

/** Mounts the verified React Menu with the same props and actions as the native fixture. */
async function mount(page, scripts, profile) {
  await page.setContent(`<!doctype html><style>
    #mount {
      padding: 32px;
      width: 360px;
      max-width: 100%;
    }
  </style><main id="mount"></main>`);
  await page.evaluate(trackMenuModePopups);
  for (const content of scripts) await page.addScriptTag({ content });
  await page.addScriptTag({ content: `const readMenuMode = ${readMenuMode};` });

  const version = await page.evaluate(({ profile, initial, items }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: element, useState } = React;

    /** Owns the live Menu props and records callbacks against the committed root. */
    function Fixture() {
      const [mode, setMode] = useState('inline');
      const [collapsed, setCollapsed] = useState(profile.startCollapsed ?? false);
      const [revision, setRevision] = useState(0);
      const [openKeys, setOpenKeys] = useState(profile.controlled ? initial : undefined);
      const [events, setEvents] = useState([]);

      /** Records the committed mode at delivery and applies controlled changes when accepted. */
      function onOpenChange(next) {
        const event = [revision, readMenuMode() ?? null, [...next]];
        setEvents(previous => [...previous, event]);
        if (profile.controlled === 'accept') setOpenKeys(next);
      }

      /** Marks the actual mount of a popup under the current branch. */
      function popupRender(origin, info) {
        return element('div', { 'data-mode-popup': info.keys.at(-1) }, origin);
      }

      const explicitCollapse = profile.responsive ? profile.inlineCollapsed : collapsed;
      const collapseProps = mode === 'inline' && explicitCollapse !== undefined
        ? { inlineCollapsed: explicitCollapse } : {};
      const menu = element(antd.Menu, { id: 'mode-menu', items, mode, disabledOverflow: true,
        triggerSubMenuAction: 'click', defaultOpenKeys: initial, openKeys,
        ...collapseProps,
        'aria-label': `Mode menu ${revision}`, onOpenChange, popupRender });
      const content = profile.responsive
        ? element(antd.Layout.Sider, { breakpoint: 'md' }, menu) : menu;

      return element(antd.ConfigProvider, { theme: { token: { motion: false } } },
        content,
        element('button', { id: 'mode-refresh', onClick: () => setRevision(revision + 1) }),
        element('button', { id: 'mode-toggle-collapse', onClick: () => setCollapsed(!collapsed) }),
        element('button', { id: 'mode-replace-keys', onClick: () => setOpenKeys(['other']) }),
        element('button', { id: 'mode-release', onClick: () => setOpenKeys(undefined) }),
        ...['inline', 'vertical', 'horizontal'].map(next => element('button', {
          key: next, id: `mode-${next}`, onClick: () => setMode(next)
        })),
        element('output', { id: 'mode-events' }, JSON.stringify(events)));
    }

    const root = ReactDOM.createRoot(document.getElementById('mount'));
    ReactDOM.flushSync(() => root.render(element(Fixture)));
    return antd.version;
  }, { profile, initial: menuModeInitial, items: menuModeItems });
  assert.equal(version, antDesignReactReference.version);
}

/** Runs each transition from a new Menu and records the public DOM and callbacks. */
async function capture(browser, scripts) {
  const cases = {};
  for (const profile of menuModeProfiles) {
    const page = await browser.newPage({ viewport: menuModeViewport });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) errors.push(message.text());
    });

    try {
      await mount(page, scripts, profile);
      await settleMenuMode(page);
      const frames = [await readMenuModeFrame(page)];

      for (const step of profile.steps) {
        await performMenuModeStep(page, step);
        await settleMenuMode(page);
        frames.push(await readMenuModeFrame(page));
      }

      assert.deepEqual(errors, [], profile.id);
      cases[profile.id] = frames;
    }
    finally {
      await page.close();
    }
  }
  return cases;
}

const output = process.argv[2];
assert.ok(output, 'Pass the output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
  args: process.platform === 'linux' ? ['--enable-gpu', '--use-angle=vulkan'] : ['--enable-gpu']
});
try {
  const cases = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), cases);
  const { version, revision, archives, dayjs } = antDesignReactReference;
  const reference = { version, revision, archives, dayjs, browser: browser.version(), repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
