// Captures direct CSSMotion delegation using the verified Ant Design React browser build.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  createPopupMotionHooks, isSharedMotion, observePopupMotion, popupMotionReferenceProfiles,
  readPopupMotion, startsPopupMotionOpen
} from '../popup/popup-motion-driver.ts';

const viewport = { width: 960, height: 720 };
const { version, locale, timeZone } = antDesignReactReference;

/** Mounts the original component owners and changes visibility through their props. */
function mountFixture(profile) {
  const { createElement: h, useState } = React;
  const { Tooltip, Popover, Popconfirm, Slider, Typography } = antd;
  const shared = globalThis.isSharedMotion(profile);

  /** Captures the original trigger and motion callbacks in one log per mount. */
  function Owner() {
    const [open, setOpen] = useState(globalThis.startsPopupMotionOpen(profile));
    const [entries, setEntries] = useState([]);

    /** Appends a callback without reading application state from within the motion. */
    function emit(entry) {
      setEntries(items => [...items, entry]);
    }

    const hooks = globalThis.createPopupMotionHooks(profile, emit);
    const props = {
      open: shared ? undefined : open,
      mouseEnterDelay: 0,
      mouseLeaveDelay: 0,
      title: 'Motion payload',
      rootClassName: 'motion-surface-probe',
      popupStyle: { width: 141, paddingLeft: 7, zIndex: 660 },
      classNames: { container: 'motion-container' },
      styles: { container: { paddingLeft: 11 } },
      motion: {
        motionName: 'fallback-motion',
        motionDeadline: 70,
        onVisibleChanged: value => emit({ part: 'fallback', step: 'settled', open: value })
      },
      popupMotion: profile === 'clear' ? undefined : hooks,
      forceRender: profile === 'force-render' || profile === 'override-force-render'
        || profile === 'immediate-leave',
      destroyOnHidden: profile === 'destroy-on-hidden',
      afterOpenChange: value => emit({ part: 'owner', step: 'settled', open: value }),
      onOpenChange: setOpen
    };
    const trigger = h('button', { id: 'motion-trigger' }, 'Motion trigger');

    /** Creates the selected source owner with the equivalent delegation boundary. */
    function renderComponent() {
      switch (profile) {
        case 'popover': return h(Popover, { ...props, content: 'Details' }, trigger);
        case 'popconfirm': return h(Popconfirm, props, trigger);
        case 'slider': return h(Slider, {
          defaultValue: 42, tooltip: props, style: { width: 300, margin: '55px 64px' }
        });
        case 'typography': return h(Typography.Text, {
          id: 'motion-trigger', style: { width: 100 }, ellipsis: { tooltip: props }
        }, 'Text that overflows the available width');
        default: {
          const tooltip = h(Tooltip, props, trigger);
          return shared ? h(Tooltip.UniqueProvider, null, tooltip) : tooltip;
        }
      }
    }

    return h('main', { style: { padding: 100 } },
      renderComponent(),
      h('button', { id: 'motion-switch', onClick: () => setOpen(value => !value) }, 'Switch'),
      h('output', { id: 'motion-events', hidden: true }, JSON.stringify(entries))
    );
  }

  ReactDOM.createRoot(document.querySelector('#root')).render(h(Owner));
}

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
const cases = {};

// Include the last visible motion state if the observation fails.
async function captureMotion(page, profile) {
  try {
    return await observePopupMotion(page, profile);
  }
  catch (error) {
    const state = await readPopupMotion(page, profile);
    throw new Error(`Could not record ${profile}: ${JSON.stringify(state)}`, { cause: error });
  }
}

try {
  const page = await browser.newPage({ viewport, locale, timezoneId: timeZone });
  page.setDefaultTimeout(10000);
  const scripts = loadAntDesignReactScripts();
  for (const profile of popupMotionReferenceProfiles) {
    await page.goto('about:blank');
    await page.setContent('<div id="root"></div><style>.motion-probe-hidden{display:none}</style>');
    for (const content of scripts) {
      await page.addScriptTag({ content });
    }
    assert.equal(await page.evaluate(() => antd.version), version);
    for (const fn of [createPopupMotionHooks, isSharedMotion, startsPopupMotionOpen]) {
      await page.addScriptTag({ content: `globalThis.${fn.name} = ${fn.toString()}` });
    }
    await page.evaluate(mountFixture, profile);
    cases[profile] = await captureMotion(page, profile);
  }
}
finally {
  await browser.close();
}

const reference = { ...antDesignReactReference, viewport };
const output = process.argv[2] ?? new URL('./ant-design-popup-motion-reference.json', import.meta.url);
writeFileSync(output, `${JSON.stringify({ reference, cases }, null, 2)}\n`);
