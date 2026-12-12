// Records native outside presses and hover transitions in the published ColorPicker.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import { pauseColorPickerClock } from '../color-picker-popover-metrics.ts';
import {
  colorPickerOutsideProfiles, observeColorPickerOutsidePress
} from '../color-picker/color-picker-outside-press-driver.ts';

const { version, locale, timeZone } = antDesignReactReference;
const viewport = { width: 1090, height: 720 };

/** Mounts a public ColorPicker and the neighboring or owned controls for one case. */
function mountColorPicker(profile) {
  const { createElement: h, useState } = React;
  const { ColorPicker, ConfigProvider, DatePicker, Popover, Slider, Tooltip } = antd;
  const theme = { token: { motion: false } };
  const delays = { mouseEnterDelay: 0.12, mouseLeaveDelay: 0.12 };

  /** Logs the requests and actions alongside controlled visibility. */
  function Fixture() {
    const [open, setOpen] = useState(true);
    const [requests, setRequests] = useState([]);
    const [actions, setActions] = useState([]);

    /** Commits visibility only for a profile that accepts the request. */
    function request(next) {
      setRequests(previous => [...previous, next]);
      if (profile.accept) setOpen(next);
    }

    /** Distinguishes a delivered click from a press consumed before target activation. */
    function record(action) {
      setActions(previous => [...previous, action]);
    }

    /** Retains the actual palette and adds a common target beside the popup trigger. */
    function renderPanel(content) {
      return h(React.Fragment, null, content, h('div', {
        style: {
          display: 'flex',
          justifyContent: 'space-between'
        }
      }, h('button', {
        id: 'color-press-inside', type: 'button', onClick: () => record('inside')
      }, 'Inside'), profile.peer === 'owned' && h(Popover, {
        open: true, trigger: [], unique: false, placement: 'right',
        getPopupContainer: node => node.ownerDocument.body,
        content: h('button', {
          id: 'color-press-peer', type: 'button', onClick: () => record('peer')
        }, 'Owned popover')
      }, h('button', { type: 'button' }, 'Owned trigger'))));
    }

    /** Mounts the external press targets away from the color palette. */
    function renderNeighbor() {
      if (profile.peer === 'calendar') {
        return h('div', {
          style: {
            position: 'absolute',
            top: 70,
            left: 655
          }
        }, h(DatePicker, { open: true, classNames: { popup: { root: 'color-press-calendar' } } }));
      }
      if (profile.peer !== 'neighbors') return null;

      return h(React.Fragment, null, h('div', {
        style: {
          position: 'absolute',
          top: 365,
          left: 665
        }
      }, h(Tooltip, {
        open: true, trigger: [], unique: false, getPopupContainer: node => node.ownerDocument.body,
        title: h('button', {
          id: 'color-press-peer', type: 'button', onClick: () => record('peer')
        }, 'Neighboring Tooltip')
      }, h('span', null, 'Tooltip trigger'))), h('div', {
        id: 'color-press-range',
        style: {
          position: 'absolute',
          top: 513,
          left: 665,
          width: 255
        }
      }, h(Slider, { range: true, defaultValue: [30, 65], tooltip: { open: false, formatter: null },
        ariaLabelForHandle: ['First', 'Last'] })));
    }

    const picker = h(ColorPicker, {
      open, trigger: profile.trigger, defaultValue: '#1677ff',
      classNames: { popup: { root: 'color-press-primary' } },
      panelRender: renderPanel, onOpenChange: request
    }, h('button', { id: 'color-press-trigger', type: 'button' }, 'Pick a color'));
    return h(ConfigProvider, { theme, popover: delays },
      h('div', { style: { margin: '85px 70px' } }, picker),
      renderNeighbor(),
      h('button', { id: 'color-press-outside', type: 'button',
        style: {
          position: 'absolute',
          top: 635,
          left: 760
        }
      }, 'Outside'),
      h('output', { id: 'color-press-requests', hidden: true }, JSON.stringify(requests)),
      h('output', { id: 'color-press-actions', hidden: true }, JSON.stringify(actions)));
  }

  const root = ReactDOM.createRoot(document.getElementById('root'));
  ReactDOM.flushSync(() => root.render(h(Fixture)));
}

/** Isolates focus and touch history for every profile. */
async function capture(browser, scripts) {
  const cases = {};
  for (const profile of colorPickerOutsideProfiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId: timeZone, hasTouch: true });
    page.setDefaultTimeout(7500);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) errors.push(message.text());
    });

    try {
      await page.setContent('<!doctype html><body style="margin:0"><div id="root"></div></body>');
      await pauseColorPickerClock(page);
      for (const script of scripts) await page.addScriptTag({ content: script });
      assert.equal(await page.evaluate(() => antd.version), version);
      await page.evaluate(mountColorPicker, profile);
      cases[profile.id] = await observeColorPickerOutsidePress(page, profile);
      assert.deepEqual(errors, [], profile.id);
    }
    catch (error) {
      throw new Error('Could not capture ColorPicker presses for ' + profile.id
        + ' ' + JSON.stringify(errors), { cause: error });
    }
    finally {
      await page.close();
    }
  }
  return cases;
}

const [output] = process.argv.slice(2);
assert.ok(output, 'Pass the ColorPicker outside press reference output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const cases = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), cases);
  const reference = { ...antDesignReactReference, viewport, browser: browser.version(), repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
