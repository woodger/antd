import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { runInContext } from 'node:vm';
import { chromium } from '@playwright/test';
import {
  breadcrumbRendererItems, breadcrumbRendererParams, breadcrumbRendererViewport,
  observeBreadcrumbRenderer
} from '../breadcrumb/breadcrumb-renderer-driver.ts';
import {
  antDesignReactReference, createAntDesignReactServerContext, loadAntDesignReactScripts
} from './ant-design-react-source.mjs';

/** Mounts the public React Breadcrumb with the same value and menu transitions. */
async function mount(page) {
  const version = await page.evaluate(({ routes, initialParams }) => {
    const h = React.createElement;
    const theme = { token: { motion: false } };
    const arrow = h('span', { 'data-value-arrow': '', 'aria-hidden': 'true' }, '+');

    /** Changes owner-provided parameters and authored content while keeping the route keys. */
    function Owner() {
      const [params, setParams] = React.useState(initialParams);
      const [mode, setMode] = React.useState('text');
      const [reveal, setReveal] = React.useState(false);
      const [events, setEvents] = React.useState([]);
      const record = (...entry) => setEvents(previous => [...previous, entry]);
      const items = routes.map(item => item.key === 'menu' ? {
        ...item,
        menu: { ...item.menu, 'aria-label': 'Related pages', onClick: info => record('command', info.key) },
        dropdownProps: { trigger: ['click'], onOpenChange: (open, info) => record('open', open, info.source) }
      } : item);

      /** Uses the original route's identity to select the requested ReactNode output. */
      function itemRender(item, current) {
        switch (item.key) {
          case 0: return [h('a', { key: 'home', 'data-rendered-home': '', href: '#workspace-' + current.id },
            'Workspace ' + current.id), [0, false]];
          case 'omitted': return reveal ? ['Recovered ', 0] : undefined;
          case 'menu': {
            if (mode === 'empty') return null;
            if (mode === 'authored') {
              const link = h('a', { key: 'authored', 'data-rendered-menu': '', href: '#authored-' + current.id },
                'Authored project ' + current.id);
              return [link, [0, false]];
            }
            return ['Project ', [current.id, false]];
          }
          case 'false': return false;
          case 'empty': return '';
          case 'array': return [];
          case 'last': return reveal ? null : 0;
        }
      }

      return h('section', { id: 'breadcrumb-renderer-owner' },
        h('button', { type: 'button', onClick: () => setParams({ id: 42, group: 'r/d & q' }) },
          'Update breadcrumb params'),
        h('button', { type: 'button', onClick: () => setMode('empty') }, 'Use empty title'),
        h('button', { type: 'button', onClick: () => setMode('authored') }, 'Use authored trigger'),
        h('button', { type: 'button', onClick: () => setReveal(true) }, 'Reveal omitted item'),
        h('output', { id: 'breadcrumb-renderer-events' }, JSON.stringify(events)),
        h(antd.ConfigProvider, { theme }, h(antd.Breadcrumb, {
          id: 'rendered-trail', 'aria-label': 'Rendered trail', params, items, itemRender,
          dropdownIcon: arrow, styles: { item: { outlineOffset: 5 }, separator: { outlineOffset: 2 } }
        })));
    }

    const root = ReactDOM.createRoot(document.getElementById('mount'));
    ReactDOM.flushSync(() => root.render(h(Owner)));
    return antd.version;
  }, { routes: breadcrumbRendererItems, initialParams: breadcrumbRendererParams });
  assert.equal(version, antDesignReactReference.version);
}

/** Captures renderer arguments at invocation time during DOM-free server rendering. */
function captureServer() {
  const context = createAntDesignReactServerContext();
  const cases = JSON.parse(runInContext(`JSON.stringify([false, true].map(reveal => {
    const items = ${JSON.stringify(breadcrumbRendererItems)};
    const params = ${JSON.stringify(breadcrumbRendererParams)};
    const calls = [];
    const body = ReactDOMServer.renderToStaticMarkup(React.createElement(antd.Breadcrumb, {
      items, params,
      itemRender(item, current, routes, paths) {
        calls.push({ key: item.key, params: current, paths: [...paths],
          sameItem: item === items.find(route => route.key === item.key), sameRoutes: routes === items,
          sameParams: current === params });
        switch (item.key) {
          case 0: return 0;
          case 'omitted': return reveal ? ['Recovered ', 0] : undefined;
          case 'menu': return null;
          case 'false': return false;
          case 'empty': return '';
          case 'array': return [];
          case 'last': return reveal ? null : 0;
        }
      }
    }));
    return { reveal, calls, body };
  }))`, context));
  const literalParameters = JSON.parse(runInContext(`JSON.stringify((() => {
    const calls = [];
    const body = ReactDOMServer.renderToStaticMarkup(React.createElement(antd.Breadcrumb, {
      params: { '[': 'open' }, items: [{ path: ':[', title: 'Route :[' }],
      itemRender(item, params, routes, paths) {
        calls.push([item.title, params['['], paths[0]]);
        return 0;
      }
    }));
    return { calls, body };
  })())`, context));
  return { cases, literalParameters };
}

/** Collects the trace in a fresh page and treats source warnings and errors as failures. */
async function capture(browser, scripts) {
  const { locale, timeZone } = antDesignReactReference;
  const page = await browser.newPage({ viewport: breadcrumbRendererViewport, locale, timezoneId: timeZone });
  page.setDefaultTimeout(8000);
  const diagnostics = [];
  page.on('pageerror', error => diagnostics.push(error.message));
  page.on('console', message => {
    if (['warning', 'error'].includes(message.type())) diagnostics.push(message.text());
  });

  try {
    await page.setContent('<main id="mount"></main>');
    for (const content of scripts) await page.addScriptTag({ content });

    await mount(page);
    const frames = await observeBreadcrumbRenderer(page);
    assert.deepEqual(diagnostics, []);
    return frames;
  }
  catch (error) {
    throw new Error(`React Breadcrumb capture failed: ${diagnostics.join('\n')}`, { cause: error });
  }
  finally {
    await page.close();
  }
}

const output = process.argv[2];
assert.ok(output, 'Pass a reference output path');
const ssr = captureServer();
assert.deepEqual(captureServer(), ssr);
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const frames = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), frames);
  const reference = { ...antDesignReactReference, repeat: 2, viewport: breadcrumbRendererViewport,
    browser: browser.version() };
  const metadata = JSON.stringify(reference, null, 2).replaceAll('\n', '\n  ');
  const server = JSON.stringify(ssr, null, 2).replaceAll('\n', '\n  ');
  const rows = frames.map(frame => '    ' + JSON.stringify(frame)).join(',\n');
  writeFileSync(output, '{\n  "reference": ' + metadata + ',\n  "ssr": ' + server
    + ',\n  "frames": [\n' + rows + '\n  ]\n}\n');
}
finally {
  await browser.close();
}
