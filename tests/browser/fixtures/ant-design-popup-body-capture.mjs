// Records direct body overrides in the official Ant Design UMD and repeated owner updates.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { runInContext } from 'node:vm';
import { chromium } from '@playwright/test';
import {
  antDesignReactReference, createAntDesignReactServerContext, loadAntDesignReactScripts
} from './ant-design-react-source.mjs';
import {
  observePopupBodyCache, observePopupBodyGate, observePopupBodyOwner, observeSharedPopupBody,
  popupBodyCaches, popupBodyGates, popupBodyProfiles, popupBodyServerProfiles, popupBodyServerStates
} from '../popup/popup-body-driver.ts';

const viewport = { width: 960, height: 680 };
const { version, locale, timeZone } = antDesignReactReference;

/** Mounts the original components with direct Trigger options in their normal owner props. */
function mountFixture(profile) {
  const { createElement: h, useState, Fragment } = React;
  const { ConfigProvider, Popconfirm, Popover, Slider, Tooltip, Typography } = antd;
  const cache = profile.endsWith('-cache');
  const noTitle = profile.endsWith('-empty');
  const shared = profile === 'shared';
  const title = noTitle ? '' : 'Built-in';

  /** Changes the authored options independently from the popup's default title and body. */
  function Owner() {
    const [stage, setStage] = useState(0);
    const [events, setEvents] = useState([]);
    const trigger = h('button', { id: 'popup-body-trigger', type: 'button' }, 'Trigger');
    const sliderStyle = { width: 300, margin: '50px 80px' };

    /** Records the dispatch order in the fixture DOM. */
    function record(event) {
      setEvents(previous => [...previous, event]);
    }

    /** Includes explicit undefined so the Trigger can distinguish clearing from omission. */
    function makeOptions() {
      const base = {
        id: profile === 'pinned-range' ? undefined : 'popup-body-panel',
        rootClassName: 'popup-body-probe',
        classNames: { container: 'default-container' },
        arrow: false,
        popupStyle: { minWidth: 60, minHeight: 18 },
        open: shared || profile === 'active-range' ? undefined : true,
        trigger: shared ? 'hover' : 'click',
        mouseEnterDelay: 0,
        mouseLeaveDelay: 0,
        onPopupClick: () => record('popup'),
        onOpenChange: next => { if (noTitle) record(next ? 'open' : 'close'); }
      };
      if (cache) {
        const label = ['Before', 'First', 'Second', 'Fresh', 'Removed', 'Forced'][stage];
        return {
          ...base, open: stage === 1, fresh: stage === 3, destroyOnHidden: stage >= 4,
          forceRender: stage === 5, popup: () => {
            document.getElementById('popup-body-stage')?.setAttribute('data-produced', 'true');
            return h(Fragment, null, h('input', {
              'data-popup-draft': '', 'aria-label': 'Draft', defaultValue: 'Initial'
            }), label);
          }
        };
      }
      if (noTitle) return { ...base, open: stage !== 0, popup: 'Replacement' };
      if (shared) return { ...base, popup: stage === 0 ? 'Shared first' : 'Shared next' };

      switch (stage) {
        case 1: return { ...base, popup: h('button', {
          'data-direct-body': '', type: 'button', onClick: () => record('body')
        }, 'Authored') };
        case 2: return { ...base, popup: () => ['Computed ', 0] };
        case 3: return { ...base, popup: undefined };
        case 4: return { ...base, popup: false };
        case 5: return { ...base, popup: 0 };
        default: return base;
      }
    }

    /** Delivers the same options through each original Ant Design owner. */
    function draw() {
      const options = makeOptions();
      const thumbTooltip = stage === 5 ? { ...options, formatter: () => '' } : options;
      switch (profile) {
        case 'popover':
        case 'popover-cache':
        case 'popover-empty': return h(Popover, {
          ...options, title, content: noTitle ? undefined : 'Details',
          'aria-label': noTitle ? undefined : 'Popover details'
        }, trigger);
        case 'popconfirm':
        case 'popconfirm-empty': return h(Popconfirm, {
          ...options, title, okText: 'Confirm', cancelText: 'Cancel', onConfirm: () => record('confirm')
        }, trigger);
        case 'slider': return h(Slider, { defaultValue: 35, tooltip: thumbTooltip, style: sliderStyle });
        case 'pinned-range':
        case 'active-range': return h(Slider, {
          range: true, defaultValue: [30, 70], tooltip: thumbTooltip, style: sliderStyle
        });
        case 'typography': return h(Typography.Text, {
          id: 'popup-body-trigger', style: { width: 100 }, ellipsis: { tooltip: { ...options, title } }
        }, 'Text that overflows the available width');
        case 'shared': return h(Tooltip.UniqueProvider, null, h(Tooltip, { ...options, title }, trigger));
        default: return h(Tooltip, { ...options, title }, trigger);
      }
    }

    return h(ConfigProvider, { theme: { token: { motion: false } } },
      h('button', {
        id: 'popup-body-next', type: 'button', onClick: () => setStage(current => current + 1)
      }, 'Change'),
      h('output', { id: 'popup-body-stage', hidden: true }, stage),
      h('output', { id: 'popup-body-log', hidden: true }, JSON.stringify(events)),
      h('div', { style: { margin: '100px 120px' } }, draw())
    );
  }

  const root = ReactDOM.createRoot(document.querySelector('#root'));
  ReactDOM.flushSync(() => root.render(h(Owner)));
}

/** Runs one independent fixture per profile and rejects source warnings and errors. */
async function capture(browser, scripts, profiles) {
  const cases = {};
  for (const profile of profiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId: timeZone });
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) errors.push(message.text());
    });
    try {
      await page.setContent('<style>body { margin: 0 }</style><main id="root"></main>');
      for (const content of scripts) await page.addScriptTag({ content });
      assert.equal(await page.evaluate(() => antd.version), version);
      await page.addScriptTag({ content: `(${mountFixture})(${JSON.stringify(profile)});` });
      if (profile === 'shared') cases[profile] = await observeSharedPopupBody(page);
      else if (popupBodyCaches.includes(profile)) cases[profile] = await observePopupBodyCache(page);
      else if (popupBodyGates.includes(profile)) cases[profile] = await observePopupBodyGate(page);
      else cases[profile] = await observePopupBodyOwner(page, profile);
      assert.deepEqual(errors, [], profile);
    }
    catch (error) {
      throw new Error(`Could not record ${profile}`, { cause: error });
    }
    finally {
      await page.close();
    }
  }
  return cases;
}

/** Separates producer evaluation from the absence of portaled markup in React's server output. */
function renderServerCases(profiles, states) {
  const h = React.createElement;
  const { Popconfirm, Popover, Slider, Tooltip } = antd;
  const components = { tooltip: Tooltip, popover: Popover, popconfirm: Popconfirm };
  const cases = {};
  for (const name of profiles) {
    cases[name] = {};
    for (const state of states) {
      let calls = 0;
      const options = {
        title: 'Built-in', open: state === 'open', forceRender: state === 'forced',
        popup: () => {
          calls += 1;
          return 'DirectSSRToken';
        }
      };
      const trigger = h('button', { type: 'button' }, 'Trigger');
      const component = components[name];
      const owner = name === 'slider' ? h(Slider, { defaultValue: 35, tooltip: options })
        : name === 'shared' ? h(Tooltip.UniqueProvider, null, h(Tooltip, options, trigger))
          : h(component, options, trigger);
      const html = ReactDOMServer.renderToString(owner);
      cases[name][state] = { calls, mounted: html.includes('DirectSSRToken') };
    }
  }

  return cases;
}

/** Uses the pinned React server renderer in a context without DOM APIs. */
function captureServer() {
  const context = createAntDesignReactServerContext();
  const profiles = JSON.stringify(popupBodyServerProfiles);
  const states = JSON.stringify(popupBodyServerStates);
  return runInContext(`(${renderServerCases})(${profiles}, ${states});`, context);
}

const [path, ...profiles] = process.argv.slice(2);
assert.ok(path, 'Pass the reference path');
const selected = profiles.length ? profiles : popupBodyProfiles;
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const scripts = loadAntDesignReactScripts();
  const cases = await capture(browser, scripts, selected);
  assert.deepEqual(await capture(browser, scripts, selected), cases);
  const server = captureServer();
  assert.deepEqual(JSON.stringify(captureServer()), JSON.stringify(server));
  const reference = { ...antDesignReactReference, viewport, browser: browser.version(), repeat: 2 };
  writeFileSync(path, JSON.stringify({ reference, cases, server }, null, 2) + '\n');
}
finally {
  await browser.close();
}
