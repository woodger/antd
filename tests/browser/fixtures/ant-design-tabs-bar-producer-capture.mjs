import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import {
  observeTabsBarProducer, tabsBarProducerItems, tabsBarProducerViewport
} from '../tabs/tabs-bar-producer-driver.ts';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';

/** Uses the published renderTabBar and its default component with the same overrides. */
async function mount(page) {
  const version = await page.evaluate(entries => {
    const h = React.createElement;
    const barStyle = { paddingTop: 6 };
    const styles = { header: { paddingTop: 29, backgroundColor: '#e6f4ff' } };
    const input = (label, defaultValue) => h('input', { 'aria-label': label, defaultValue });
    const items = entries.map(item => ({ ...item,
      children: item.key === '1' ? input('Panel one draft', 'First panel')
        : item.key === '6' ? input('Panel six draft', 'Last panel') : undefined }));

    /** Holds observable owner events independently of which header is rendered. */
    function Owner() {
      const [updated, setUpdated] = React.useState(false);
      const [mode, setMode] = React.useState('bar');
      const [events, setEvents] = React.useState([]);
      const record = (...event) => setEvents(previous => [...previous, event]);

      /** Wraps the default navigation, overrides its props, and decorates each original node. */
      function renderTabBar(props, DefaultTabBar) {
        if (mode === 'zero') return 0;
        if (mode === 'empty') return undefined;

        const bar = h(DefaultTabBar, {
          ...props,
          activeKey: updated ? '2' : props.activeKey,
          tabBarGutter: 0,
          style: updated ? { paddingTop: 11 } : props.style,
          className: 'computed-default-bar',
          onTabClick: (key, event) => {
            record('bar', key);
            props.onTabClick(key, event);
          }
        }, node => React.cloneElement(node, { 'data-produced-tab': node.props['data-node-key'] }));
        const meta = `${props.id}/${props.activeKey}/${props.tabPosition}/${props.tabBarGutter}`;
        return [h('output', { key: 'meta', 'data-bar-props': '' }, meta), [0,
          h('div', { key: 'wrap', 'data-produced-bar-wrapper': '' },
            input('Header draft', 'Initial header'), bar), false]];
      }

      return h('section', { id: 'tabs-bar-producer-fixture' },
        h(antd.ConfigProvider, { theme: { token: { motion: false } } }, h(antd.Tabs, {
          id: 'producer-tabs', items, tabBarStyle: barStyle, styles, renderTabBar,
          tabBarGutter: 16, more: { trigger: 'click' }, onTabClick: key => record('click', key),
          onChange: key => record('change', key)
        })),
        h('button', { type: 'button', onClick: () => setUpdated(true) }, 'Update bar'),
        h('button', { type: 'button', onClick: () => setMode('zero') }, 'Replace with zero'),
        h('button', { type: 'button', onClick: () => setMode('empty') }, 'Replace with empty'),
        h('button', { type: 'button', onClick: () => setMode('bar') }, 'Restore bar'),
        h('output', { 'data-bar-events': '' }, JSON.stringify(events)));
    }

    const root = ReactDOM.createRoot(document.querySelector('main'));
    ReactDOM.flushSync(() => root.render(h(Owner)));
    return antd.version;
  }, tabsBarProducerItems);
  assert.equal(version, antDesignReactReference.version);
}

/** Checks the same browser actions in a fresh document and records any source failures. */
async function capture(browser, scripts) {
  const { locale, timeZone } = antDesignReactReference;
  const page = await browser.newPage({ viewport: tabsBarProducerViewport, locale, timezoneId: timeZone });
  page.setDefaultTimeout(10_000);
  const diagnostics = [];
  page.on('pageerror', error => diagnostics.push(error.message));
  page.on('console', message => {
    if (['error', 'warning'].includes(message.type())) diagnostics.push(message.text());
  });
  try {
    await page.setContent('<main></main>');
    await page.addStyleTag({ content: '#tabs-bar-producer-fixture { width: 280px; }'
      + ' #tabs-bar-producer-fixture .ant-tabs-tab { width: 100px; }' });
    for (const content of scripts) await page.addScriptTag({ content });
    await mount(page);
    const frames = await observeTabsBarProducer(page);
    assert.deepEqual(diagnostics, []);
    return frames;
  }
  catch (error) {
    throw new Error(`Ant Design tab bar capture failed: ${diagnostics.join('\n')}`, { cause: error });
  }
  finally {
    await page.close();
  }
}

const output = process.argv[2];
assert.ok(output, 'Pass an output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const frames = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), frames);
  const reference = { ...antDesignReactReference, rcTabs: '1.13.0', repeat: 2,
    viewport: tabsBarProducerViewport, browser: browser.version() };
  const metadata = JSON.stringify(reference, null, 2).replaceAll('\n', '\n  ');
  const rows = frames.map(item => '    ' + JSON.stringify(item)).join(',\n');
  writeFileSync(output, '{\n  "reference": ' + metadata + ',\n  "frames": [\n' + rows + '\n  ]\n}\n');
}
finally {
  await browser.close();
}
