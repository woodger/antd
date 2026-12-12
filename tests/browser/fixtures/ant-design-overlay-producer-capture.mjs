// Records data producers from the verified Ant Design React package in Chromium and SSR.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { runInContext } from 'node:vm';
import { chromium } from '@playwright/test';
import {
  antDesignReactReference, createAntDesignReactServerContext, loadAntDesignReactScripts
} from './ant-design-react-source.mjs';
import {
  observeOverlayProducers, overlayDraftLabel, overlayProducerProfiles, overlayProducerViewport
} from '../popup/overlay-producer-driver.ts';

/** Mounts the reference with stable producer identities and real widget triggers. */
async function mount(page, scripts, profile) {
  await page.setContent('<main id="mount"></main>');
  for (const content of scripts) {
    await page.addScriptTag({ content });
  }

  const version = await page.evaluate(({ profile, draftLabel }) => {
    const { React, ReactDOM, antd } = window;
    const { ConfigProvider, Popover, Tooltip } = antd;
    const h = React.createElement;
    const labels = ['Initial', 'Changed', 'Hidden'];
    const theme = { token: { motion: false } };
    const heading = h('b', { 'data-produced': 'heading', key: 'heading' }, '*');
    const detail = h('em', { 'data-produced': 'detail', key: 'detail' }, '+');
    const editor = h('input', { 'aria-label': draftLabel, defaultValue: 'Initial draft', key: 'draft' });
    const calls = window.overlayProducerCalls = [];
    let currentPhase = 0;

    /** Returns ordinary, falsey or nested content on each render of the owner. */
    function produce(slot) {
      return () => {
        calls.push([currentPhase, slot]);
        if (currentPhase === 4) return slot === 'content' ? false : undefined;
        if (currentPhase === 3) return slot === 'content' ? true : 0;
        const label = labels[currentPhase];
        return slot === 'content' ? [label, ' body ', [detail, 0, editor]]
          : [label, ' heading ', [heading, 0]];
      };
    }

    const title = produce('title');
    const overlay = produce('overlay');
    const content = produce('content');

    /** Updates the producer's input without remounting the widget or changing its function. */
    function App() {
      const [phase, setPhase] = React.useState(0);
      const [open, setOpen] = React.useState(false);
      const [events, setEvents] = React.useState([]);
      currentPhase = phase;
      const settings = {
        open,
        trigger: 'click',
        fresh: profile.fresh,
        onOpenChange: next => {
          setOpen(next);
          setEvents(previous => [...previous, next]);
        }
      };
      const trigger = h('button', { type: 'button' }, 'Open renderer panel');
      const control = profile.family === 'popover'
        ? h(Popover, { ...settings, title, content }, trigger)
        : h(Tooltip, { ...settings, title: profile.source === 'title' ? title : 'Fallback',
          overlay: profile.source === 'overlay' ? overlay : undefined }, trigger);

      return h('section', { id: 'overlay-producer-fixture', style: { padding: 210 } },
        h('div', { 'data-producer-phase': phase }),
        h('button', { onClick: () => setPhase(phase + 1), type: 'button' }, 'Next renderer value'),
        h(ConfigProvider, { theme }, control),
        h('output', { id: 'overlay-producer-events', hidden: true }, JSON.stringify(events)));
    }

    const root = ReactDOM.createRoot(document.getElementById('mount'));
    ReactDOM.flushSync(() => root.render(h(App)));
    return antd.version;
  }, { profile, draftLabel: overlayDraftLabel });
  assert.equal(version, antDesignReactReference.version);
}

/** Starts each capture with fresh popup state and requires a clean browser console. */
async function capture(browser, scripts, profile) {
  const { locale, timeZone } = antDesignReactReference;
  const page = await browser.newPage({ viewport: overlayProducerViewport, locale, timezoneId: timeZone });
  page.setDefaultTimeout(6_000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (['error', 'warning'].includes(message.type())) errors.push(message.text());
  });

  try {
    await mount(page, scripts, profile);
    const observed = await observeOverlayProducers(page, profile);
    assert.deepEqual(errors, [], profile.id);
    return { profile: profile.id, ...observed };
  }
  finally {
    await page.close();
  }
}

/** Checks when callback data is evaluated in a DOM-free render of closed widgets. */
function captureServer() {
  const context = createAntDesignReactServerContext();
  return runInContext(`(() => {
    const h = React.createElement;
    const calls = [];
    const produce = (slot, result) => () => { calls.push(slot); return result; };
    const trigger = h('button', null, 'Trigger');
    const content = h('main', null,
      h(antd.Tooltip, { title: produce('tooltip.title', 0) }, trigger),
      h(antd.Tooltip, { title: 0, overlay: produce('tooltip.unusedOverlay', 'unused') }, trigger),
      h(antd.Popover, { title: produce('popover.title', false),
        content: produce('popover.content', 'Description') }, trigger));
    const markup = ReactDOMServer.renderToString(content);
    return { calls, panelRendered: markup.includes('role="tooltip"') };
  })()`, context);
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
    for (const profile of overlayProducerProfiles) {
      cases.push(await capture(browser, scripts, profile));
    }
    runs.push(cases);
  }

  assert.deepEqual(runs[0], runs[1]);
  const reference = { ...antDesignReactReference, browser: browser.version(),
    viewport: overlayProducerViewport, repeat: runs.length };
  writeFileSync(output, JSON.stringify({ reference, server: captureServer(), cases: runs[0] }, null, 2) + '\n');
}
finally {
  await browser.close();
}
