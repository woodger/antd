// Records the menu adapter in the pinned, published Ant Design React package.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  breadcrumbListedEntries, breadcrumbMenuEntries, breadcrumbMenuOptionProfiles, breadcrumbMenuShapes,
  observeBreadcrumbMenuOrigin, observeBreadcrumbMenuTitles
} from '../breadcrumb/breadcrumb-menu-options-driver.ts';
import { pauseOutsidePressClock } from '../popup/overlay-outside-press-driver.ts';

const viewport = { width: 1100, height: 760 };
const { version, locale, timeZone } = antDesignReactReference;

/** Mounts the same public route and exercises the menu options without internal React hooks. */
function mount({ profile, options, listed, shapes }) {
  const { createElement: h, useState, isValidElement } = React;
  const theme = { token: { motion: false } };

  /** Keeps the same draft input when the owner supplies or removes the original menu. */
  function MenuOptions() {
    const [shape, setShape] = useState('omitted');
    const [keys, setKeys] = useState([]);
    const [events, setEvents] = useState([]);

    /** Records callback order and the original label supplied in the selection payload. */
    function record(event) {
      setEvents(previous => [...previous, event]);
    }

    /** Tests the callback argument itself and keeps the same input across changes. */
    function render(origin) {
      const shape = origin === undefined ? 'absent' : 'present';
      return h(React.Fragment, null,
        h('span', { 'data-breadcrumb-origin': shape }, shape),
        h('input', { id: 'breadcrumb-options-draft', 'aria-label': 'Draft' }), origin);
    }

    const menu = {
      'aria-label': 'Breadcrumb options',
      selectable: true,
      multiple: true,
      triggerSubMenuAction: 'click',
      openKeys: keys,
      onOpenChange(next) {
        setKeys(next);
        record(['keys', [...next]]);
      },
      onClick: info => record(['click', info.key]),
      onSelect(info) {
        const label = info.itemData.label;
        const data = isValidElement(label) ? {
          tag: label.type, children: label.props.children, href: label.props.href
        } : label;
        record(['select', info.key, info.keyPath, info.selectedKeys, data]);
      },
      ...(profile === 'titles' ? { items: options } : shape === 'omitted' ? {} : {
        items: shape === 'listed' ? listed : shape === 'empty' ? [] : undefined
      })
    };
    const dropdownProps = {
      trigger: ['click'],
      classNames: { root: 'breadcrumb-options-panel' },
      popupRender: profile === 'titles' ? undefined : render,
      onOpenChange: (open, info) => record(['open', open, info.source])
    };
    const items = [{
      title: 'Project options',
      href: profile === 'titles' ? '#options' : undefined,
      menu,
      dropdownProps
    }];
    const arrow = h('span', { 'data-breadcrumb-options-arrow': '', 'aria-hidden': true }, '⌄');
    const trigger = profile === 'dropdown'
      ? h(antd.Dropdown, { ...dropdownProps, menu }, h('button', { type: 'button' },
        'Project options ', arrow))
      : h(antd.Breadcrumb, { items, dropdownIcon: arrow });

    return h('main', { 'data-current-shape': shape, style: { padding: '100px 160px' } },
      h(antd.ConfigProvider, { theme }, trigger),
      ...shapes.map(target => h('button', {
        key: target, type: 'button', 'data-options-shape': target, hidden: true,
        onClick: () => setShape(target)
      }, target)),
      h('output', { hidden: true, id: 'breadcrumb-options-events' }, JSON.stringify(events)));
  }

  const root = ReactDOM.createRoot(document.getElementById('root'));
  ReactDOM.flushSync(() => root.render(h(MenuOptions)));
  return antd.version;
}

/** Uses a fresh document for each profile to isolate menu and focus state. */
async function capture(browser, scripts) {
  const cases = {};
  for (const profile of breadcrumbMenuOptionProfiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId: timeZone });
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['error', 'warning'].includes(message.type())) errors.push(message.text());
    });

    try {
      await page.setContent('<!doctype html><body style="margin:0"><div id="root"></div></body>');
      await pauseOutsidePressClock(page);
      for (const script of scripts) await page.addScriptTag({ content: script });
      assert.equal(await page.evaluate(mount, {
        profile, options: breadcrumbMenuEntries, listed: breadcrumbListedEntries,
        shapes: breadcrumbMenuShapes
      }), version);

      cases[profile] = profile === 'titles' ? await observeBreadcrumbMenuTitles(page)
        : await observeBreadcrumbMenuOrigin(page);
      assert.deepEqual(errors, [], profile);
    }
    finally {
      await page.close();
    }
  }
  return cases;
}

const [output] = process.argv.slice(2);
assert.ok(output, 'Pass a Breadcrumb menu options output path');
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
