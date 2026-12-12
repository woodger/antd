// Measures the returns and inheritance of the published Menu icon callbacks.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  menuIconPhases, menuIconProfiles, menuIconValues, menuIconViewport, observeMenuIconRenders
} from '../menu/menu-icon-render-driver.ts';

/** Mounts each renderer as a React component through the official Menu props. */
async function mount(page, scripts, profile) {
  await page.setContent('<main id="mount"></main>');
  for (const content of scripts) {
    await page.addScriptTag({ content });
  }

  const version = await page.evaluate(({ profile, phases, values }) => {
    const { React, ReactDOM, antd } = window;
    const { ConfigProvider, Dropdown, Menu } = antd;
    const h = React.createElement;
    const Phase = React.createContext('composed');
    const theme = { token: { motion: false } };
    const part = h('b', { key: 'expand', 'data-rendered-menu-icon': 'expand' }, '+');
    const item = h('em', { key: 'item', 'data-rendered-menu-icon': 'item' }, '*');
    document.documentElement.dir = profile.direction;

    /** Returns the same values from stable callback identities in each phase. */
    function renderer(owner, isExpand) {
      return function Icon(info) {
        const phase = React.useContext(Phase);
        if (phase === 'composed' || phase === 'local' || phase === 'branch') {
          const mark = isExpand ? part : item;
          const active = isExpand ? info.isOpen : info.isSelected;
          return [' ', [mark, owner, ':', info.eventKey, active ? ':active:' : ':idle:', 0]];
        }
        return values[phase];
      };
    }

    const provider = { expandIcon: renderer('provider', true) };
    const direct = [' Direct ', [3]];
    const local = renderer('local', true);
    const branch = renderer('branch', true);
    const rootItem = renderer('root', false);
    const branchItem = renderer('branch', false);
    const leaf = renderer('leaf', false);

    /** Controls selection and expansion while swapping scope inputs. */
    function App() {
      const [index, setIndex] = React.useState(0);
      const [openKeys, setOpen] = React.useState(['outer']);
      const [selectedKeys, setSelected] = React.useState(['leaf']);
      const [events, setEvents] = React.useState([]);
      const phase = phases[index];
      const menu = {
        triggerSubMenuAction: 'click',
        expandIcon: phase === 'local' ? local : direct,
        itemIcon: rootItem,
        selectable: true,
        openKeys,
        selectedKeys,
        onOpenChange: keys => {
          setOpen(keys);
          setEvents(current => [...current, 'open:' + keys.join(',')]);
        },
        onSelect: info => {
          setSelected(info.selectedKeys);
          setEvents(current => [...current, 'select:' + info.key]);
        },
        items: [
          { key: 'outer', label: 'Outer', className: 'icon-probe-outer',
            expandIcon: phase === 'branch' ? branch : undefined,
            itemIcon: phase === 'branch' ? branchItem : undefined,
            children: [
              { key: 'inner', label: 'Inner', className: 'icon-probe-inner', children: [
                { key: 'nested', label: 'Nested' }
              ] },
              { key: 'leaf', label: 'Leaf', className: 'icon-probe-leaf',
                itemIcon: phase === 'branch' ? leaf : undefined },
              { key: 42, label: 'Inherited', className: 'icon-probe-inherited', itemIcon: 0 }
            ] },
          { key: 'sibling', label: 'Sibling', className: 'icon-probe-sibling',
            children: [{ key: 'alternative', label: 'Alternative' }] },
          { key: 'other', label: 'Other', className: 'icon-probe-other' }
        ]
      };
      const control = profile.id === 'dropdown'
        ? h(Dropdown, { open: true, menu }, h('button', { type: 'button' }, 'Browse'))
        : h(Menu, { ...menu, mode: 'inline' });

      return h('section', { id: 'menu-icon-render', 'data-phase': phase },
        h('button', { type: 'button', onClick: () => setIndex(index + 1) }, 'Next icon result'),
        h(Phase.Provider, { value: phase },
          h(ConfigProvider, { theme, direction: profile.direction, menu: provider }, control)),
        h('output', { id: 'menu-icon-events' }, JSON.stringify(events)));
    }

    const root = ReactDOM.createRoot(document.querySelector('#mount'));
    ReactDOM.flushSync(() => root.render(h(App)));
    return antd.version;
  }, { profile, phases: menuIconPhases, values: menuIconValues });
  assert.equal(version, antDesignReactReference.version);
}

/** Replays one widget in isolation and checks its diagnostics. */
async function capture(browser, scripts, profile) {
  const { locale, timeZone } = antDesignReactReference;
  const page = await browser.newPage({ viewport: menuIconViewport, locale, timezoneId: timeZone });
  page.setDefaultTimeout(6_000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (['error', 'warning'].includes(message.type())) errors.push(message.text());
  });
  try {
    await mount(page, scripts, profile);
    const observed = await observeMenuIconRenders(page, profile);
    assert.deepEqual(errors, [], profile.id);
    return { profile: profile.id, ...observed };
  }
  finally {
    await page.close();
  }
}

const output = process.argv[2];
assert.ok(output, 'Pass the output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
  args: process.platform === 'linux' ? ['--enable-gpu', '--use-angle=vulkan'] : ['--enable-gpu']
});
try {
  const runs = [];
  for (let repeat = 0; repeat < 2; repeat++) {
    const cases = [];
    for (const profile of menuIconProfiles) {
      cases.push(await capture(browser, scripts, profile));
    }
    runs.push(cases);
  }

  assert.deepEqual(runs[0], runs[1]);
  const reference = { ...antDesignReactReference, browser: browser.version(),
    viewport: menuIconViewport, repeat: runs.length };
  const header = JSON.stringify(reference, null, 2).replaceAll('\n', '\n  ');
  const cases = runs[0].map(entry => '    ' + JSON.stringify(entry)).join(',\n');
  writeFileSync(output, '{\n  "reference": ' + header + ',\n  "cases": [\n' + cases + '\n  ]\n}\n');
}
finally {
  await browser.close();
}
