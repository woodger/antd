// Captures the confirmation renderer from the verified Ant Design React archives.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { runInContext } from 'node:vm';
import { chromium } from '@playwright/test';
import {
  antDesignReactReference, createAntDesignReactServerContext, loadAntDesignReactScripts
} from './ant-design-react-source.mjs';
import {
  confirmationDraftLabel, confirmationProducerProfiles, confirmationProducerViewport,
  observeConfirmationProducers
} from '../popconfirm/popconfirm-producer-driver.ts';

/** Mounts a stable provider and two stable functions that read the current owner data. */
async function mount(page, scripts, profile) {
  await page.setContent('<main id="mount"></main>');
  for (const content of scripts) {
    await page.addScriptTag({ content });
  }

  const version = await page.evaluate(({ profile, draftLabel }) => {
    const { React, ReactDOM, antd } = window;
    const h = React.createElement;
    const { ConfigProvider, Popconfirm } = antd;
    const theme = { token: { motion: false } };
    const labels = ['Initial', 'Before open', 'Open edit', 'Hidden edit'];
    const titlePart = h('b', { key: 'title', 'data-confirm-produced': 'title' }, '!');
    const descriptionPart = h('em', { key: 'description', 'data-confirm-produced': 'description' }, '+');
    const draft = h('input', { key: 'draft', 'aria-label': draftLabel, defaultValue: 'Initial draft' });
    const calls = window.confirmationProducerCalls = [];
    let phase = 0;

    /** Reads the data only when Ant Design invokes the authored function. */
    function producer(slot) {
      return () => {
        calls.push([phase, slot]);
        if (phase === 5) return slot === 'title' ? false : '';
        if (phase === 4) return slot === 'title' ? 0 : true;
        const label = labels[phase];
        return slot === 'title' ? [label, ' heading ', [titlePart, 0]]
          : [label, ' details ', [descriptionPart, 0, draft]];
      };
    }

    const title = producer('title');
    const description = producer('description');

    /** Supplies data and records the public action and visibility events. */
    function Fixture() {
      const [current, setCurrent] = React.useState(0);
      const [open, setOpen] = React.useState(false);
      const [events, setEvents] = React.useState([]);
      phase = current;
      const control = h(Popconfirm, {
        title, description, open, trigger: 'click', fresh: profile.fresh,
        forceRender: profile.forceRender, destroyOnHidden: profile.destroyOnHidden,
        okText: 'Confirm removal', cancelText: 'Keep entry',
        onOpenChange: value => {
          setOpen(value);
          setEvents(previous => [...previous, 'open:' + value]);
        },
        afterOpenChange: value => setEvents(previous => [...previous, 'after:' + value]),
        onConfirm: () => { setEvents(previous => [...previous, 'confirm']); }
      }, h('button', { type: 'button' }, 'Remove entry'));

      return h('section', { id: 'confirmation-producer-fixture', style: { padding: 210 } },
        h('div', { 'data-confirmation-phase': current }),
        h('button', { type: 'button', onClick: () => setCurrent(current + 1) }, 'Advance confirmation data'),
        h(ConfigProvider, { theme }, control),
        h('output', { id: 'confirmation-producer-events', hidden: true }, JSON.stringify(events)));
    }

    const root = ReactDOM.createRoot(document.getElementById('mount'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, { profile, draftLabel: confirmationDraftLabel });
  assert.equal(version, antDesignReactReference.version);
}

/** Collects one independent browser trace and checks its diagnostics. */
async function capture(browser, scripts, profile) {
  const { locale, timeZone } = antDesignReactReference;
  const page = await browser.newPage({
    viewport: confirmationProducerViewport, locale, timezoneId: timeZone, reducedMotion: 'reduce'
  });
  page.setDefaultTimeout(7000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (['error', 'warning'].includes(message.type())) errors.push(message.text());
  });

  try {
    await mount(page, scripts, profile);
    const observed = await observeConfirmationProducers(page, profile);
    assert.deepEqual(errors, [], profile.id);
    return { profile: profile.id, ...observed };
  }
  finally {
    await page.close();
  }
}

/** Confirms that a server render never reaches the data-producing panel. */
function captureServer() {
  return runInContext(`(() => {
    const h = React.createElement;
    const profiles = [{}, { fresh: true }, { forceRender: true }, { open: true },
      { forceRender: true, destroyOnHidden: true }];
    return profiles.map(options => {
      const calls = [];
      const card = h(antd.Popconfirm, {
        ...options,
        title: () => { calls.push('title'); return 0; },
        description: () => { calls.push('description'); return false; }
      }, h('button', null, 'Remove entry'));
      const body = ReactDOMServer.renderToString(card);
      return { options, calls, panel: body.includes('ant-popconfirm-inner-content') };
    });
  })()`, createAntDesignReactServerContext());
}

const output = process.argv[2];
assert.ok(output, 'Pass an output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
  args: process.platform === 'linux' ? ['--enable-gpu', '--use-angle=vulkan'] : ['--enable-gpu']
});
try {
  const runs = [];
  for (let repeat = 0; repeat < 2; repeat++) {
    const cases = [];
    for (const profile of confirmationProducerProfiles) {
      cases.push(await capture(browser, scripts, profile));
    }
    runs.push(cases);
  }

  assert.deepEqual(runs[0], runs[1]);
  const reference = { ...antDesignReactReference, browser: browser.version(),
    viewport: confirmationProducerViewport, repeat: runs.length };
  const header = JSON.stringify(reference, null, 2).replaceAll('\n', '\n  ');
  const cases = runs[0].map(entry => '    ' + JSON.stringify(entry)).join(',\n');
  writeFileSync(output, '{\n  "reference": ' + header + ',\n  "server": '
    + JSON.stringify(captureServer()) + ',\n  "cases": [\n' + cases + '\n  ]\n}\n');
}
finally {
  await browser.close();
}
