// Records outside presses and portal hover in the published Ant Design Menu.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts }
  from './ant-design-react-source.mjs';
import { pauseOutsidePressClock } from '../popup/overlay-outside-press-driver.ts';
import { menuOutsideProfiles, observeMenuOutsidePress } from '../menu/menu-outside-press-driver.ts';

const { version, locale, timeZone } = antDesignReactReference;
const viewport = { width: 1120, height: 730 };

/** Mounts a public Menu with the same controls and callbacks used by the Svelte fixture. */
function mountReact(profile) {
  const { createElement: h, useState } = React;
  const { ConfigProvider, Dropdown, Menu, Popover, Slider, Tooltip } = antd;
  const body = node => node.ownerDocument.body;
  const theme = { token: { motion: false } };

  /** Retains controlled requests so rejected changes can also be observed. */
  function Fixture() {
    const [keys, setKeys] = useState(profile.keys);
    const [dropdownOpen, setDropdownOpen] = useState(true);
    const [events, setEvents] = useState([]);

    /** Preserves the sequence of all callbacks in a single journal. */
    function record(event) {
      setEvents(previous => [...previous, event]);
    }

    /** Accepts controlled keys only for profiles with an updating owner. */
    function change(next) {
      record(['keys', [...next]]);
      if (profile.accept) setKeys(next);
    }

    /** Keeps the actual submenu and adds a Popover mounted outside its DOM. */
    function renderPanel(content) {
      return h(React.Fragment, null, content, h(Popover, {
        open: true, trigger: [], unique: false, placement: 'right', getPopupContainer: body,
        content: h('button', {
          id: 'menu-press-peer', type: 'button', onClick: () => record(['peer'])
        }, 'Owned action')
      }, h('button', { type: 'button' }, 'Owned popup')));
    }

    /** Adds public branch events to the profiles that exercise portal travel. */
    function hoverEvents(key) {
      return profile.hoverEvents ? {
        onMouseEnter: () => record(['enter', key]),
        onMouseLeave: () => record(['leave', key])
      } : {};
    }

    const items = [
      {
        key: 'parent', label: 'Parent', popupClassName: 'menu-press-panel-parent',
        disabled: profile.disabled, popupRender: profile.peer === 'owned' ? renderPanel : undefined,
        onTitleClick: () => record(['title', 'parent']), ...hoverEvents('parent'),
        children: [
          { key: 'parent-command', label: 'Parent command' },
          { key: 'child', label: 'Child', popupClassName: 'menu-press-panel-child',
            onTitleClick: () => record(['title', 'child']), ...hoverEvents('child'),
            children: [{ key: 'child-command', label: 'Child command' }] }
        ]
      },
      { key: 'other', label: 'Other', popupClassName: 'menu-press-panel-other',
        children: [{ key: 'other-command', label: 'Other command' }] }
    ];
    const settings = {
      items, mode: profile.mode ?? 'vertical', triggerSubMenuAction: profile.trigger, multiple: true,
      openKeys: profile.uncontrolled ? undefined : keys,
      defaultOpenKeys: profile.keys,
      onOpenChange: change,
      onClick: ({ key }) => record(['command', key]),
      ...(profile.defaultHost ? {} : { getPopupContainer: body }),
      subMenuOpenDelay: 0.12, subMenuCloseDelay: 0.12,
      style: { width: 190 }
    };
    const widget = profile.dropdown ? h(Dropdown, {
      open: dropdownOpen, trigger: ['click'], menu: settings,
      classNames: { root: 'menu-press-dropdown-panel' },
      onOpenChange(next, info) {
        record(['dropdown', next, info.source]);
        if (profile.accept) setDropdownOpen(next);
      }
    }, h('button', { id: 'menu-press-dropdown', type: 'button' }, 'Open menu')) : h(Menu, settings);

    return h(ConfigProvider, { theme },
      h('div', { id: 'menu-press-stage', style: { margin: '70px 60px' } }, widget),
      profile.peer === 'neighbors' && h(React.Fragment, null,
        h('div', {
          style: {
            position: 'absolute',
            left: 690,
            top: 358
          }
        }, h(Tooltip, {
          open: true, trigger: [], unique: false, getPopupContainer: body,
          title: h('button', {
            id: 'menu-press-peer', type: 'button', onClick: () => record(['peer'])
          }, 'Neighboring Tooltip')
        }, h('span', null, 'Tooltip trigger'))),
        h('div', {
          id: 'menu-press-range',
          style: {
            position: 'absolute',
            left: 690,
            top: 501,
            width: 240
          }
        }, h(Slider, { range: true, defaultValue: [30, 65],
          tooltip: { open: false, formatter: null }, ariaLabelForHandle: ['First', 'Last'] }))),
      h('button', {
        id: 'menu-press-outside', type: 'button',
        style: {
          position: 'absolute',
          left: 790,
          top: 635
        }
      }, 'Outside'),
      h('button', {
        id: 'menu-press-owner', type: 'button', hidden: true, onClick: () => setKeys([...keys, 'other'])
      }, 'Open a sibling'),
      h('output', { id: 'menu-press-journal', hidden: true }, JSON.stringify(events)));
  }

  const root = ReactDOM.createRoot(document.getElementById('root'));
  ReactDOM.flushSync(() => root.render(h(Fixture)));
}

/** Isolates each profile's focus, native touch state, and callback history. */
async function capture(browser, scripts) {
  const cases = {};
  for (const profile of menuOutsideProfiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId: timeZone, hasTouch: true });
    page.setDefaultTimeout(7500);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) errors.push(message.text());
    });

    try {
      await page.setContent('<!doctype html><body style="margin:0"><div id="root"></div></body>');
      await pauseOutsidePressClock(page);
      for (const script of scripts) await page.addScriptTag({ content: script });
      assert.equal(await page.evaluate(() => antd.version), version);
      await page.evaluate(mountReact, profile);
      cases[profile.id] = await observeMenuOutsidePress(page, profile);
      assert.deepEqual(errors, [], profile.id);
    }
    catch (error) {
      throw new Error('Could not capture Menu presses for ' + profile.id
        + ' ' + JSON.stringify(errors), { cause: error });
    }
    finally {
      await page.close();
    }
  }
  return cases;
}

const [output] = process.argv.slice(2);
assert.ok(output, 'Pass the Menu outside press reference output path');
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
