// Captures direct popup overrides and Slider's delegated content in the pinned React build.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  observeForcedSliderOverlay, observePopupSurface, observeSliderOverlay, observeSliderOverlayRequest,
  overlayProfiles, popupSurfaceProfiles
} from '../popup/popup-surface-driver.ts';

const viewport = { width: 960, height: 680 };
const { version, locale, timeZone } = antDesignReactReference;

/** Mounts the original React owners without wrappers around their popup implementations. */
function mountFixture(profile) {
  const { createElement: h, useState } = React;
  const { ConfigProvider, Popconfirm, Popover, Slider, Tooltip, Typography } = antd;
  const overrides = [
    {},
    { popupClassName: 'override-root', popupStyle: { fontSize: 24, paddingLeft: 7, width: 160 } },
    { popupClassName: '', popupStyle: {} },
    { popupClassName: undefined, popupStyle: undefined },
    {}
  ];

  /** Exposes owner changes through the DOM while keeping the original trigger mounted. */
  function Owner() {
    const [stage, setStage] = useState(0);
    const [requests, setRequests] = useState([]);
    const surface = {
      ...overrides[stage],
      open: profile === 'shared' ? undefined : true,
      rootClassName: 'authored-root',
      classNames: { root: 'semantic-root', container: 'semantic-container' },
      styles: {
        root: { fontSize: 19, paddingTop: 9, zIndex: 660 },
        container: { paddingBottom: 8, lineHeight: 1.2 }
      },
      zIndex: 612,
      mouseEnterDelay: 0,
      mouseLeaveDelay: 0
    };
    const sliderStyle = { width: 300, margin: '55px 64px' };
    const trigger = h('button', { type: 'button', id: 'popup-surface-trigger' }, 'Trigger');

    /** Changes the replacement independently of the authored value formatter. */
    function sliderOptions() {
      const options = {
        open: profile === 'active-range' ? undefined : true,
        formatter: value => `value ${value}`
      };
      switch (stage) {
        case 1: return { ...options, overlay: 'Override' };
        case 2: return { ...options, overlay: () => 'Produced' };
        case 3: return { ...options, overlay: 'Override', formatter: () => 0 };
        case 4: return { ...options, overlay: 'Override', formatter: () => null };
        case 5: return { ...options, overlay: () => null };
        case 6: return { ...options, overlay: 'Override', formatter: null };
        case 7: return { ...options, overlay: false };
        default: return options;
      }
    }

    /** Uses equivalent public owner options for each captured component. */
    function renderCase() {
      switch (profile) {
        case 'tooltip': return h(Tooltip, { ...surface, title: 'Tooltip', color: '#422653' }, trigger);
        case 'popover': return h(Popover, { ...surface, title: 'Popover', content: 'Details' }, trigger);
        case 'popconfirm': return h(Popconfirm, { ...surface, title: 'Confirm' }, trigger);
        case 'slider': return h(Slider, { defaultValue: 35, tooltip: surface, style: sliderStyle });
        case 'typography': return h(Typography.Text, {
          id: 'popup-surface-trigger', style: { width: 100 },
          ellipsis: { tooltip: { ...surface, title: 'Tooltip' } }
        }, 'Text that overflows the available width');
        case 'shared': return h(Tooltip.UniqueProvider, null,
          h(Tooltip, { ...surface, title: 'Shared', trigger: 'hover' }, trigger));
        case 'requests': return h(Slider, {
          defaultValue: 35, style: sliderStyle,
          tooltip: {
            open: false, formatter: null, overlay: 'Override', trigger: 'focus',
            onOpenChange: next => setRequests(previous => [...previous, next])
          }
        });
        case 'force-render': return h(Slider, {
          defaultValue: 35, style: sliderStyle,
          tooltip: {
            open: false, forceRender: true, fresh: stage === 2,
            formatter: stage === 0 ? () => 0 : () => '',
            overlay: stage === 0 ? 'Override' : 'Updated'
          }
        });
        case 'single': return h(Slider, {
          defaultValue: 35, tooltip: sliderOptions(), style: sliderStyle
        });
        default: return h(Slider, {
          range: true, defaultValue: [30, 70], tooltip: sliderOptions(), style: sliderStyle
        });
      }
    }

    return h(ConfigProvider, { theme: { token: { motion: false } } },
      h('button', {
        type: 'button', id: 'popup-surface-next', onClick: () => setStage(current => current + 1)
      }, 'Advance'),
      h('output', { hidden: true, id: 'popup-surface-stage' }, stage),
      h('output', { hidden: true, id: 'popup-surface-requests' }, JSON.stringify(requests)),
      h('div', { style: { margin: '100px 120px' } }, renderCase())
    );
  }

  const root = ReactDOM.createRoot(document.querySelector('#root'));
  ReactDOM.flushSync(() => root.render(h(Owner)));
}

/** Measures each component in an isolated page and checks the pinned source version. */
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
      await page.setContent('<style>body { margin: 0 }</style><main id="root"></main>');
      for (const content of scripts) await page.addScriptTag({ content });
      assert.equal(await page.evaluate(() => antd.version), version);
      await page.addScriptTag({ content: `(${mountFixture})(${JSON.stringify(profile)});` });
      if (profile === 'requests') {
        cases[profile] = await observeSliderOverlayRequest(page);
      }
      else if (profile === 'force-render') {
        cases[profile] = await observeForcedSliderOverlay(page);
      }
      else if (overlayProfiles.includes(profile)) {
        cases[profile] = await observeSliderOverlay(page, profile);
      }
      else {
        cases[profile] = await observePopupSurface(page, profile);
      }
      assert.deepEqual(errors, [], profile);
    }
    catch (error) {
      throw new Error(`Could not capture ${profile}`, { cause: error });
    }
    finally {
      await page.close();
    }
  }
  return cases;
}

const [path, ...profiles] = process.argv.slice(2);
assert.ok(path, 'Pass the reference path');
const selected = profiles.length ? profiles : popupSurfaceProfiles;
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const cases = await capture(browser, scripts, selected);
  assert.deepEqual(await capture(browser, scripts, selected), cases);
  const reference = { ...antDesignReactReference, viewport, browser: browser.version(), repeat: 2 };
  writeFileSync(path, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
