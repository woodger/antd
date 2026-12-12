// Captures two-axis stretch from the official React build and its delegated Trigger.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  getPopupStretchProfile, observePopupStretch, popupStretchMotionCss, popupStretchProfiles,
  popupStretchViewport
} from '../popup/popup-stretch-driver.ts';

const { version, revision, archives, dayjs, locale, timeZone } = antDesignReactReference;
const viewport = popupStretchViewport;

/** Mounts each normal wrapper with a resizable anchor and an optional styled portal. */
function mountFixture(sample) {
  const { createElement: h, useState } = React;
  const {
    Avatar, ConfigProvider, Dropdown, FloatButton, Form, Menu, Popconfirm, Popover, Rate,
    Segmented, Slider, Table, Tabs, Tooltip, Typography
  } = antd;
  const tabs = Array.from({ length: 8 }, (_, index) => ({
    key: String(index), label: 'Overflow tab ' + index
  }));
  const copy = 'A narrow text column needs an ellipsis when its content is too long. '.repeat(4);
  const authored = {
    override: { width: 122, height: 74, minWidth: 96, minHeight: 0, maxWidth: 480 },
    percent: { width: '50%', height: '25%', minWidth: 96, minHeight: 0, maxWidth: 480 },
    clear: { width: null, height: null, minWidth: '', minHeight: null },
    contentBox: { boxSizing: 'content-box', padding: 12 }
  };

  /** Resolves the normal component portal when its containing block participates in the case. */
  function getPopupContainer() {
    return document.getElementById('probe-stretch-portal');
  }

  /** Provides a stable intrinsic content box in all the geometry comparisons. */
  function content() {
    return h('div', { style: { width: 88, height: 34 } }, 'Popup content');
  }

  /** Keeps the same owner while changing its authored styles, dimensions, and open state. */
  function Fixture() {
    const [open, setOpen] = useState(false);
    const [stretch, setStretch] = useState(sample.late ? undefined : 'width height minWidth minHeight');
    const [size, setSize] = useState([144.25, 66.5]);
    const [style, setStyle] = useState('');
    const [rescaled, setRescaled] = useState(false);
    const [width, height] = size;
    const customPortal = Boolean(sample.transform || sample.kind === 'relative');
    const options = {
      open, stretch, forceRender: true, unique: sample.shared, arrow: false,
      rootClassName: 'probe-stretch-popup', placement: 'bottomLeft',
      trigger: sample.point ? ['contextMenu'] : ['click'],
      alignPoint: sample.point, hideAction: [], onOpenChange: setOpen,
      getPopupContainer: customPortal ? getPopupContainer : undefined,
      styles: style ? { root: authored[style] } : undefined,
      motion: sample.motion ? { motionName: 'probe-stretch-motion' } : undefined
    };
    const tooltip = { ...options, title: content() };
    const button = h('button', {
      id: 'probe-stretch-trigger', type: 'button',
      style: {
        width,
        height,
        boxSizing: 'border-box'
      }
    }, 'Popup trigger');

    /** Uses the owner that delegates the geometry to the upstream trigger. */
    function renderOwner() {
      switch (sample.family) {
        case 'dropdown':
          return h(Dropdown, { ...options, transitionName: '', popupRender: content }, button);
        case 'tabs':
          return h(Tabs, {
            items: tabs, style: { width: 185 }, classNames: { popup: { root: 'probe-stretch-popup' } },
            more: { ...options, visible: open, transitionName: '', popupRender: content }
          });
        case 'popover':
          return h(Popover, { ...options, content: content() }, button);
        case 'popconfirm':
          return h(Popconfirm, { ...options, title: 'Confirm', description: content() }, button);
        case 'typography':
          return h(Typography.Paragraph, {
            id: 'probe-stretch-trigger',
            style: {
              width,
              height,
              lineHeight: '22px'
            },
            ellipsis: { rows: 1, tooltip: { ...options, title: content() } }
          }, copy);
        case 'avatar':
          return h(Avatar.Group, {
            size: width === 144.25 ? 32 : width === 98.25 ? 24 : 160,
            max: { count: 1, popover: { ...options, title: null, content: content() } }
          },
            h(Avatar, { key: 'a' }, 'A'), h(Avatar, { key: 'b' }, 'B'));
        case 'slider':
          return h(Slider, {
            range: sample.range, style: { width: 260 },
            defaultValue: sample.range ? [20, 72] : 18,
            tooltip: { ...options, formatter: content }
          });
        case 'form':
          return h(Form, null, h(Form.Item, { label: 'Field', tooltip }, h('input')));
        case 'segmented':
          return h(Segmented, { options: [{ value: 'one', label: 'Option', tooltip }] });
        case 'rate':
          return h(Rate, { count: 1, style: { fontSize: width / 4 }, tooltips: [tooltip] });
        case 'float':
          return h(FloatButton, { tooltip });
        case 'menu':
          return h(Menu, { mode: 'inline', inlineCollapsed: true, tooltip,
            items: [{ key: 'one', label: 'Option' }] });
        case 'table':
          return h(Table, {
            dataSource: [{ key: 'row', name: 'Row' }], pagination: false,
            columns: [{ key: 'name', dataIndex: 'name', title: 'Name', sorter: true,
              showSorterTooltip: { ...tooltip, target: 'sorter-icon' } }]
          });
        default:
          return h(Tooltip, { ...options, title: content() }, button);
      }
    }

    const owner = renderOwner();
    const actions = {
      open: () => setOpen(true), close: () => setOpen(false),
      small: () => setSize([98.25, 54.75]), wide: () => setSize([386, 170]),
      roomy: () => setSize([269.5, 145]),
      minimum: () => setStretch('minWidth minHeight'), exact: () => setStretch('width height'),
      'width-min': () => setStretch('width minHeight'),
      'height-min': () => setStretch('minWidth height'),
      remove: () => setStretch(undefined),
      override: () => setStyle('override'), percent: () => setStyle('percent'),
      'clear-styles': () => setStyle('clear'), 'default-styles': () => setStyle(''),
      'content-box': () => setStyle('contentBox'),
      rescale: () => setRescaled(true)
    };
    return h(ConfigProvider, { theme: { token: { motion: sample.motion } } },
      h('div', { id: 'probe-stretch-controls' },
        Object.entries(actions).map(([id, run]) => h('button', {
          key: id, type: 'button', id: 'probe-stretch-' + id, onClick: run
        }, id))),
      h('div', { id: 'probe-stretch-stage' },
        sample.shared ? h(Tooltip.UniqueProvider, null, owner) : owner),
      h('div', { id: 'probe-stretch-portal', style: {
        transform: rescaled ? 'scale(1.12, 0.9)' : sample.transform,
        zoom: sample.zoom
      } })
    );
  }
  const root = ReactDOM.createRoot(document.getElementById('root'));
  ReactDOM.flushSync(() => root.render(h(Fixture)));
}

const fixtureCss = `
  #probe-stretch-stage {
    position: absolute;
    left: 285px;
    top: 158px;
  }
  #probe-stretch-portal {
    position: absolute;
    left: 100px;
    top: 100px;
    width: 522px;
    height: 465px;
    transform-origin: 0 0;
    pointer-events: none;
  }
`;

/** Keeps the browser and authored settings fixed while the two independent runs capture each trace. */
async function capture(browser, scripts, profiles) {
  const cases = {};
  for (const profile of profiles) {
    const page = await browser.newPage({
      viewport, locale, timezoneId: timeZone, reducedMotion: 'no-preference'
    });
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
      await page.addStyleTag({ content: fixtureCss + popupStretchMotionCss });
      await page.addScriptTag({
        content: `(${mountFixture})(${JSON.stringify(getPopupStretchProfile(profile))});`
      });
      cases[profile] = await observePopupStretch(page, profile);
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

const [path, ...selected] = process.argv.slice(2);
assert.ok(path, 'Pass the upstream capture output path');
const profiles = selected.length ? selected : popupStretchProfiles;
assert.ok(profiles.every(profile => popupStretchProfiles.includes(profile)));
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const cases = await capture(browser, scripts, profiles);
  assert.deepEqual(await capture(browser, scripts, profiles), cases);
  const reference = {
    version, revision, archives, dayjs, viewport, locale, timeZone, browser: browser.version(), repeat: 2
  };
  writeFileSync(path, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
