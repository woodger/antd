import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import {
  observePopupProducer, popupProducerNestedClass, popupProducerPanelClass, popupProducerProfiles,
  popupProducerTabs, popupProducerViewport
} from '../popup-render-producer-driver.ts';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';

/** Mounts the three original producer contracts with the same authored controls. */
async function mount(page, profile, rawTabsArray) {
  const version = await page.evaluate(({ profile, panelClass, nestedClass, tabs, rawTabsArray }) => {
    const h = React.createElement;
    const marker = text => h('output', { key: 'meta', 'data-popup-meta': '' }, text);
    const editor = () => h('input', { key: 'draft', 'aria-label': 'Popup draft', defaultValue: 'Initial draft' });
    const list = content => h(React.Fragment, { key: 'origin' }, content);

    /** Keeps the event record outside the portal while the popup content changes. */
    function Owner() {
      const [events, setEvents] = React.useState([]);
      const [mode, setMode] = React.useState('full');
      const [menuSupplied, setMenuSupplied] = React.useState(true);
      const record = (...event) => setEvents(previous => [...previous, event]);
      let widget;
      let actions;
      if (profile === 'dropdown') {
        const menu = menuSupplied ? {
          items: [{ key: 'run', label: 'Run command' }], onClick: ({ key }) => record('click', key)
        } : undefined;
        widget = h(antd.Dropdown, {
          trigger: ['click'], menu, rootClassName: panelClass,
          onOpenChange: (open, { source }) => record('open', open, source),
          popupRender: origin => {
            if (mode === 'zero') return 0;
            if (mode === 'empty') return undefined;
            return [marker(origin ? 'with menu' : 'without menu'), [editor(), list(origin), false]];
          }
        }, h('button', { type: 'button' }, 'Open dropdown'));
        actions = [
          h('button', { key: 'zero', type: 'button', onClick: () => setMode('zero') }, 'Show zero'),
          h('button', { key: 'empty', type: 'button', onClick: () => setMode('empty') }, 'Show empty'),
          h('button', { key: 'standalone', type: 'button', onClick: () => {
            setMenuSupplied(false);
            setMode('full');
          } }, 'Remove menu')
        ];
      }
      else if (profile === 'menu') {
        const items = [{
          key: 'branch', label: 'Branch', popupClassName: panelClass, children: [
            { key: 'action', label: 'Branch action' },
            { key: 'nested', label: 'Nested', popupClassName: nestedClass,
              children: [{ key: 'unused', label: 'Unused command' }], popupRender: () => 0 }
          ]
        }];
        widget = h(antd.Menu, {
          items, style: { width: 170 }, triggerSubMenuAction: 'click',
          onOpenChange: keys => record('open', keys),
          onClick: ({ key, keyPath }) => record('click', key, keyPath),
          onSelect: ({ key, selectedKeys }) => record('select', key, selectedKeys),
          popupRender: (origin, { item, keys }) => [
            marker(`${keys.join('/')}:${item.eventKey}:${React.Children.count(item.children)}`),
            [list(origin), editor()]
          ]
        });
      }
      else {
        const more = {
          trigger: ['click'],
          popupRender: (origin, { restTabs, onClose }) => {
            const contents = [marker(restTabs.map(item => item.key).join(',')),
              [editor(), h('button', { key: 'close', type: 'button', onClick: onClose },
                'Close tabs list'), list(origin)]];
            return rawTabsArray ? contents : h('div', null, contents);
          }
        };
        widget = h(antd.Tabs, {
          className: 'popup-producer-tabs', items: tabs, tabBarGutter: 0, more,
          onChange: key => record('change', key)
        });
      }

      const provider = h(antd.ConfigProvider, { theme: { token: { motion: false } } }, widget);
      return h('section', { id: 'popup-producer-fixture' }, provider, actions,
        h('output', { 'data-popup-events': '' }, JSON.stringify(events)));
    }

    const root = ReactDOM.createRoot(document.querySelector('main'));
    ReactDOM.flushSync(() => root.render(h(Owner)));
    return antd.version;
  }, { profile, panelClass: popupProducerPanelClass, nestedClass: popupProducerNestedClass,
    tabs: popupProducerTabs, rawTabsArray });
  assert.equal(version, antDesignReactReference.version);
}

/** Captures each popup and its event trace from a fresh document. */
async function capture(browser, scripts) {
  const cases = [];
  const observations = [];
  for (const profile of [...popupProducerProfiles, 'tabs-array']) {
    const { locale, timeZone } = antDesignReactReference;
    const page = await browser.newPage({ viewport: popupProducerViewport, locale, timezoneId: timeZone });
    page.setDefaultTimeout(10_000);
    const diagnostics = [];
    page.on('pageerror', error => diagnostics.push(error.message));
    page.on('console', message => {
      if (['error', 'warning'].includes(message.type())) diagnostics.push(message.text());
    });
    try {
      await page.setContent('<main></main>');
      await page.addStyleTag({ content: '.popup-producer-tabs { width: 280px; }'
        + ' .popup-producer-tabs .ant-tabs-tab { width: 100px; }' });
      for (const content of scripts) await page.addScriptTag({ content });
      if (profile === 'tabs-array') {
        await mount(page, 'tabs', true);
        const [error] = await Promise.all([
          page.waitForEvent('pageerror'), page.locator('.ant-tabs-nav-more').click()
        ]);
        assert.match(error.message, /Minified React error #130/);
        observations.push({ profile, error: error.message });
        continue;
      }

      await mount(page, profile, false);
      const frames = await observePopupProducer(page, profile);
      assert.deepEqual(diagnostics, []);
      cases.push({ profile, frames });
    }
    catch (error) {
      throw new Error(`Ant Design ${profile} popup capture failed: ${diagnostics.join('\n')}`, {
        cause: error
      });
    }
    finally {
      await page.close();
    }
  }

  return { cases, observations };
}

const output = process.argv[2];
assert.ok(output, 'Pass an output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const snapshots = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), snapshots);
  const reference = { ...antDesignReactReference, repeat: 2,
    viewport: popupProducerViewport, browser: browser.version() };
  const metadata = JSON.stringify(reference, null, 2).replaceAll('\n', '\n  ');
  const rows = snapshots.cases.map(item => '    ' + JSON.stringify(item)).join(',\n');
  const observations = JSON.stringify(snapshots.observations, null, 2).replaceAll('\n', '\n  ');
  writeFileSync(output, '{\n  "reference": ' + metadata + ',\n  "observations": ' + observations
    + ',\n  "cases": [\n' + rows + '\n  ]\n}\n');
}
finally {
  await browser.close();
}
