// Records the trigger action selection of the pinned Ant Design React public components.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import { directActionOptions, directActionProfiles, observeDirectAction } from '../popup/direct-action-driver.ts';

const viewport = { width: 960, height: 720 };
const { version, locale, timeZone } = antDesignReactReference;

/** Renders the actual upstream components with the authored action records. */
function mount({ profile, options }) {
  const { createElement: h, useState } = React;
  const { Avatar, ConfigProvider, FloatButton, Form, Menu, Popconfirm, Popover, Rate,
    Slider, Table, Tooltip, Typography } = antd;
  const family = profile.split('-')[0];

  /** Changes the props in place and keeps the raw visibility requests. */
  function Owner() {
    const [revision, setRevision] = useState(0);
    const [requests, setRequests] = useState([]);

    /** Records one request without imposing a controlled visibility value. */
    function report(open) {
      setRequests(previous => [...previous, open]);
    }

    const settings = {
      mouseEnterDelay: 0,
      ...options[revision],
      rootClassName: 'direct-action-panel',
      mouseLeaveDelay: 0,
      onOpenChange: report
    };
    const tooltip = { ...settings, title: 'Direct action hint' };
    const trigger = h('button', { id: 'direct-action-trigger', type: 'button' }, 'Trigger');

    /** Provides the same owner configuration through the component's actual delegation path. */
    function renderComponent() {
      switch (family) {
        case 'popover': return h(Popover, tooltip, trigger);
        case 'popconfirm': return h(Popconfirm, tooltip, trigger);
        case 'slider': return h(Slider, { defaultValue: 42, tooltip: settings, style: { width: 300 } });
        case 'typography': return h(Typography.Text, {
          id: 'direct-action-trigger', tabIndex: 0,
          style: { display: 'inline-block', width: 140 }, ellipsis: { tooltip }
        }, 'Text that overflows the available width');
        case 'avatar': return h(Avatar.Group, { max: { count: 1, popover: tooltip } },
          h(Avatar, { key: 'a' }, 'A'), h(Avatar, { key: 'b' }, 'B'));
        case 'rate': return h(Rate, { count: 2, tooltips: [tooltip] });
        case 'float': return h(FloatButton, { tooltip });
        case 'form': return h(Form, null, h(Form.Item, { label: 'Field', tooltip },
          h('input', { 'aria-label': 'Field' })));
        case 'menu': return h(Menu, { mode: 'inline', inlineCollapsed: true, tooltip,
          items: [{ key: 'item', label: 'Menu item' }] });
        case 'table': return h(Table, {
          columns: [{ key: 'count', title: 'Count', dataIndex: 'count', sorter: (a, b) => a.count - b.count }],
          dataSource: [{ key: 'a', count: 3 }, { key: 'b', count: 1 }],
          showSorterTooltip: tooltip,
          pagination: false
        });
        default: {
          const child = h(Tooltip, tooltip, trigger);
          return profile === 'tooltip-shared' ? h(Tooltip.UniqueProvider, null, child) : child;
        }
      }
    }

    return h(ConfigProvider, { theme: { token: { motion: false } } },
      h('button', { id: 'direct-action-outside', type: 'button' }, 'Outside'),
      h('button', { id: 'direct-action-change', type: 'button', onClick: () => setRevision(value => value + 1) },
        'Change action'),
      h('main', { style: { padding: 120 } }, renderComponent()),
      h('output', { id: 'direct-action-log', hidden: true }, JSON.stringify(requests))
    );
  }

  ReactDOM.createRoot(document.querySelector('#root')).render(h(Owner));
}

/** Observes one isolated document using the verified script bytes. */
async function capture(browser, scripts, profile) {
  const page = await browser.newPage({ viewport, locale, timezoneId: timeZone });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(10000);
  try {
    await page.setContent('<!doctype html><style>body{margin:0}</style><div id="root"></div>');
    for (const content of scripts) {
      await page.addScriptTag({ content });
    }
    assert.deepEqual(await page.evaluate(() => [antd.version, document.compatMode]), [version, 'CSS1Compat']);
    const options = [0, 1, 2].map(revision => directActionOptions(profile, revision));
    await page.evaluate(mount, { profile, options });

    const frames = await observeDirectAction(page, profile);
    assert.deepEqual(errors, [], profile);
    return frames;
  }
  finally {
    await page.close();
  }
}

const output = process.argv[2] ?? new URL('./ant-design-direct-action-reference.json', import.meta.url);
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
const cases = {};
try {

  // Record only reproducible results and identify the failing profile on error.
  async function recordProfile(profile) {
    try {
      const frames = await capture(browser, scripts, profile);
      assert.deepEqual(await capture(browser, scripts, profile), frames);
      cases[profile] = frames;
    }
    catch (error) {
      throw new Error(`Could not record trigger actions for ${profile}`, { cause: error });
    }
  }

  for (const profile of directActionProfiles) {
    await recordProfile(profile);
  }
}
finally {
  await browser.close();
}

const reference = { ...antDesignReactReference, viewport, repeat: 2 };
const metadata = JSON.stringify(reference, null, 2).replaceAll('\n', '\n  ');
const profiles = Object.entries(cases).map(([key, value]) => `    "${key}": ${JSON.stringify(value)}`);
writeFileSync(output, `{\n  "reference": ${metadata},\n  "cases": {\n${profiles.join(',\n')}\n  }\n}\n`);
