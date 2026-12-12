import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { runInContext } from 'node:vm';
import { chromium } from '@playwright/test';
import {
  observeStepsIconRenderer, stepsIconItems, stepsIconModes, stepsIconViewport
} from '../steps/steps-icon-renderer-driver.ts';
import {
  antDesignReactReference, createAntDesignReactServerContext, loadAntDesignReactScripts
} from './ant-design-react-source.mjs';

/** Mounts public Steps with the original or a composed rc-steps icon in each slot. */
async function mount(page) {
  const version = await page.evaluate(({ records, modes }) => {
    const h = React.createElement;
    const theme = { token: { motion: false } };
    const provider = { classNames: { itemIcon: 'provider-icon' },
      styles: { itemIcon: { outlineOffset: 2, marginInlineStart: 3 } } };
    const observedRefs = [];

    /** Observes the real forwarded ref without requiring a state update from rendering. */
    function trackIcon(node) {
      observedRefs.push(node ? 'attach' : 'detach');
    }

    /** Controls the active step, icon output, and prefix independently. */
    function Owner() {
      const [mode, setMode] = React.useState('Original');
      const [current, setCurrent] = React.useState(13);
      const [collapsed, setCollapsed] = React.useState(true);
      const [inline, setInline] = React.useState(false);
      const [revised, setRevised] = React.useState(false);
      const [events, setEvents] = React.useState([]);
      const [reportedRefs, setReportedRefs] = React.useState([]);
      const prefix = revised ? 'review-steps' : 'guide-steps';
      const record = (...entry) => setEvents(list => [...list, entry]);
      const items = records.map((item, index) => ({ ...item,
        ...(index === 7 ? { onClick: event => record('item', index, event.ctrlKey) } : {})
      }));

      /** Reports icon metadata and uses the real rc-steps Icon component when requested. */
      function iconRender(original, { index, active, item, components: { Icon } }) {
        if (mode === 'Zero') return 0;
        if (mode === 'Empty') return undefined;
        const metadata = JSON.stringify([index, item.key ?? null, active, item.status,
          item.disabled ?? null, Boolean(item.icon), item.className ?? null]);
        const meta = h('span', { key: 'meta', hidden: true, 'data-icon-meta': metadata });
        if (mode === 'Original') return [meta, [0, React.cloneElement(original, { key: 'source' }), false]];

        const nested = item.key === 42 && h(Icon, { key: 'nested', className: 'nested-icon',
          'data-nested-icon': '' }, [0, ' inside']);
        const mark = React.isValidElement(item.icon)
          ? React.cloneElement(item.icon, { key: 'mark' }) : item.icon ?? index + 1;
        const created = h(Icon, { key: 'built',
          className: 'built-icon', 'data-built-icon': '', style: { outlineOffset: revised ? 8 : 6 },
          ref: item.key === 42 ? trackIcon : undefined
        }, [mark, [0, nested]]);
        return [meta, [created, false]];
      }

      return h('section', { id: 'steps-icon-renderer', 'data-icon-prefix': prefix },
        ...modes.map(label => h('button', { key: label, type: 'button', onClick: () => setMode(label) }, label)),
        h('button', { type: 'button', onClick: () => setCollapsed(value => !value) }, 'Toggle collapsed steps'),
        h('button', { type: 'button', onClick: () => setRevised(true) }, 'Change icon prefix'),
        h('button', { type: 'button', onClick: () => setInline(true) }, 'Use inline steps'),
        h('button', { type: 'button', onClick: () => setReportedRefs([...observedRefs]) }, 'Read icon ref'),
        h('output', { 'data-icon-events': '' }, JSON.stringify(events)),
        h('output', { 'data-icon-refs': '' }, JSON.stringify(reportedRefs)),
        h(antd.ConfigProvider, { theme, direction: 'rtl', steps: provider }, h(antd.Steps, {
          rootClassName: 'comparison-steps', prefixCls: prefix, items, current, initial: 10,
          responsive: false, maxCount: collapsed ? 3 : undefined, type: inline ? 'inline' : 'default',
          percent: 60, iconRender, onChange: value => {
            setCurrent(value);
            record('change', value);
          },
          classNames: { itemIcon: 'local-icon' }, styles: { itemIcon: { outlineOffset: 3 } }
        })));
    }

    const root = ReactDOM.createRoot(document.querySelector('#mount'));
    ReactDOM.flushSync(() => root.render(h(Owner)));
    return antd.version;
  }, { records: stepsIconItems, modes: stepsIconModes });
  assert.equal(version, antDesignReactReference.version);
}

/** Captures what the public render callback receives during DOM-free server rendering. */
function captureServer() {
  const context = createAntDesignReactServerContext();
  return JSON.parse(runInContext(`JSON.stringify((() => {
    const calls = [];
    const refs = [];
    const body = ReactDOMServer.renderToStaticMarkup(React.createElement(antd.Steps, {
      initial: 5, current: 6, responsive: false, items: [{ key: 0, title: 'Start' }, { title: 'Active' }],
      iconRender(_original, { index, active, item, components: { Icon } }) {
        calls.push([index, item.key ?? null, active, item.status]);
        if (active) return React.createElement(Icon, {
          className: 'server-icon', 'data-server-icon': '', ref: node => refs.push(Boolean(node))
        }, ['Server', [0, false]]);
        return undefined;
      }
    }));
    return { calls, refs, body };
  })())`, context));
}

/** Collects all renderer transitions in one page and rejects source diagnostics. */
async function capture(browser, scripts) {
  const { locale, timeZone } = antDesignReactReference;
  const page = await browser.newPage({ viewport: stepsIconViewport, locale, timezoneId: timeZone });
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
    const frames = await observeStepsIconRenderer(page);
    assert.deepEqual(diagnostics, []);
    return frames;
  }
  catch (error) {
    throw new Error(`React Steps capture failed: ${diagnostics.join('\n')}`, { cause: error });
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
  const reference = { ...antDesignReactReference, rcStepsRange: '~1.2.3', repeat: 2,
    viewport: stepsIconViewport, browser: browser.version() };
  const metadata = JSON.stringify(reference, null, 2).replaceAll('\n', '\n  ');
  const server = JSON.stringify(ssr, null, 2).replaceAll('\n', '\n  ');
  const records = frames.map(frame => '    ' + JSON.stringify(frame)).join(',\n');
  writeFileSync(output, '{\n  "reference": ' + metadata + ',\n  "ssr": ' + server
    + ',\n  "frames": [\n' + records + '\n  ]\n}\n');
}
finally {
  await browser.close();
}
