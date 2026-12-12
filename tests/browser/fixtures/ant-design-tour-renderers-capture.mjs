import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { runInContext } from 'node:vm';
import { chromium } from '@playwright/test';
import {
  observeTourRenderers, tourRendererModes, tourRendererTitles, tourRendererViewport
} from '../tour/tour-renderers-driver.ts';
import {
  antDesignReactReference, createAntDesignReactServerContext, loadAntDesignReactScripts
} from './ant-design-react-source.mjs';

/** Runs the public Tour with standard, replaced, and fallback panels in the verified distribution. */
async function mount(page) {
  const version = await page.evaluate(({ modes, titles }) => {
    const h = React.createElement;
    const theme = { token: { motion: false } };
    const observed = {};

    /** Uses the actual target element only when the source component requests it. */
    function target() {
      return document.getElementById('tour-renderer-anchor');
    }

    /** Controls the step and records owner events without mutating state during render. */
    function Owner() {
      const [mode, setMode] = React.useState('Original');
      const [current, setCurrent] = React.useState(0);
      const [open, setOpen] = React.useState(true);
      const [single, setSingle] = React.useState(false);
      const [events, setEvents] = React.useState([]);
      const [argumentsSnapshot, reportArguments] = React.useState(null);
      const record = (...entry) => setEvents(list => [...list, entry]);

      /** Captures the arguments even when the indicator section is hidden for one step. */
      function indicatorsRender(step, total) {
        observed.indicators = [step, total];
        if (mode === 'Zero') return 0;
        if (mode === 'Bigint') return 0n;
        if (mode === 'Empty') return undefined;
        return ['Step ', [step + 1, '/', total], false];
      }

      /** Retains the original React fragment inside an authored array with an editor. */
      function actionsRender(original, { current: step, total }) {
        observed.actions = [step, total];
        if (mode === 'Zero' || mode === 'Bigint') return 0;
        if (mode === 'Empty') return null;
        const editor = h('input', { key: 'editor', 'aria-label': 'Tour action draft',
          'data-tour-renderer-draft': '', defaultValue: 'Initial draft' });
        return [editor, `${step + 1}/${total} `, [0, h(React.Fragment, { key: 'native' }, original), false]];
      }

      /** Replaces the rc-tour step with content that can invoke its original navigation. */
      function renderPanel(info, index) {
        if (mode === 'Zero') return 0;
        if (mode === 'Empty') return undefined;

        const button = h('button', { key: 'advance', type: 'button', 'data-tour-step-action': '',
          className: info.classNames?.actions, style: info.styles?.actions, onClick: info.onNext },
        'Custom advance');
        return [`${info.title} ${index}/${info.current}/${info.total}/${info.prefixCls} `, [0, button]];
      }

      /** Preserves the synthetic button event metadata used by the page action observer. */
      function nextButtonProps(step) {
        return { onClick: event => record('next', step, event.ctrlKey, event.currentTarget.tagName) };
      }

      /** Replaces the steps for a new open request that has no visible indicators. */
      function openSingle() {
        setSingle(true);
        setCurrent(0);
        setOpen(true);
      }

      const steps = single ? [{ title: 'Single guide', target, nextButtonProps: nextButtonProps(0) }]
        : [
          { title: titles[0], target, nextButtonProps: nextButtonProps(0) },
          { title: titles[1], target, type: 'primary', nextButtonProps: nextButtonProps(1) },
          { title: titles[2], target, renderPanel, classNames: { actions: 'step-actions' },
            styles: { actions: { outlineOffset: 6 } } },
          { title: titles[3], target, renderPanel: undefined }
        ];

      return h('section', { id: 'tour-renderer-owner' },
        h('button', { type: 'button', id: 'tour-renderer-anchor' }, 'Guide target'),
        ...modes.map(label => h('button', { key: label, type: 'button', onClick: () => setMode(label) }, label)),
        h('button', { type: 'button', onClick: openSingle }, 'Open single step'),
        h('button', { type: 'button', onClick: () => reportArguments({ ...observed }) }, 'Read render arguments'),
        h('output', { id: 'tour-renderer-events' }, JSON.stringify(events)),
        h('output', { id: 'tour-renderer-arguments' }, JSON.stringify(argumentsSnapshot)),
        h(antd.ConfigProvider, { theme }, h(antd.Tour, {
          rootClassName: 'renderer-tour', open, current, mask: false, steps, indicatorsRender, actionsRender,
          onChange: step => {
            setCurrent(step);
            record('change', step);
          },
          onClose: step => {
            setOpen(false);
            record('close', step);
          },
          onFinish: () => record('finish')
        })));
    }

    const root = ReactDOM.createRoot(document.querySelector('#mount'));
    ReactDOM.flushSync(() => root.render(h(Owner)));
    return antd.version;
  }, { modes: tourRendererModes, titles: tourRendererTitles });
  assert.equal(version, antDesignReactReference.version);
}

/** Confirms portal mounting and renderer calls are both deferred during DOM-free SSR. */
function captureServer() {
  const context = createAntDesignReactServerContext();
  return JSON.parse(runInContext(`JSON.stringify([true, false].map(custom => {
    const calls = [];
    const step = { title: 'Server guide', target: () => { calls.push('target'); return null; } };
    if (custom) step.renderPanel = () => { calls.push('panel'); return 0; };
    const body = ReactDOMServer.renderToStaticMarkup(React.createElement(antd.Tour, {
      open: true, steps: [step],
      indicatorsRender() { calls.push('indicators'); return 0; },
      actionsRender() { calls.push('actions'); return 0; }
    }));
    return { custom, body, calls };
  }))`, context));
}

/** Replays the public interactions in a fresh page and rejects any source diagnostics. */
async function capture(browser, scripts) {
  const { locale, timeZone } = antDesignReactReference;
  const page = await browser.newPage({ viewport: tourRendererViewport, locale, timezoneId: timeZone });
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
    const frames = await observeTourRenderers(page);
    assert.deepEqual(diagnostics, []);
    return frames;
  }
  catch (error) {
    throw new Error(`React Tour capture failed: ${diagnostics.join('\n')}`, { cause: error });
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
  const reference = { ...antDesignReactReference, rcTourRange: '~2.4.0', repeat: 2,
    viewport: tourRendererViewport, browser: browser.version() };
  const metadata = JSON.stringify(reference, null, 2).replaceAll('\n', '\n  ');
  const rows = frames.map(frame => '    ' + JSON.stringify(frame)).join(',\n');
  writeFileSync(output, '{\n  "reference": ' + metadata + ',\n  "ssr": ' + JSON.stringify(ssr)
    + ',\n  "frames": [\n' + rows + '\n  ]\n}\n');
}
finally {
  await browser.close();
}
