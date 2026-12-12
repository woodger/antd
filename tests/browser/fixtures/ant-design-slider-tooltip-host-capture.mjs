// Captures Slider tooltip hosts and state from the independently verified React bundle.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  armSliderTooltipHost, disposeSliderTooltipElements, prepareSliderTooltipHost,
  readSliderTooltipHost, sliderTooltipHostProfiles, useSliderTooltipHost
} from '../slider/slider-tooltip-host-driver.ts';

const viewport = { width: 1100, height: 760 };

/** Installs an unmodified Slider with separate owners for its value and tooltip host. */
async function mount(page, scripts, profile) {
  await page.setContent('<!doctype html><main></main>');
  for (const script of scripts) await page.addScriptTag({ content: script });

  const version = await page.evaluate(profile => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useState } = React;
    const { mode, action, owner, removeHost, provider, controlled, dynamic, keyboard, atLimit } = profile;
    const theme = { token: { motion: false } };
    const initial = mode ? [30, 70] : atLimit ? 100 : 40;
    const events = [];
    let moveHost;
    const fixed = h(React.Fragment, null, 'Fixed content', h('input', {
      className: 'slider-host-draft', 'aria-label': 'Tooltip draft', defaultValue: 'Initial draft'
    }));

    /** Reads the host from the trigger's document after React updates the markup. */
    function lookup(anchor) {
      const document = anchor?.ownerDocument ?? globalThis.document;
      return document.querySelector('[data-slider-host-target]') ?? document.body;
    }

    /** Records events without requesting an update of the fixture owner. */
    function record(event) {
      events.push(event);
      document.getElementById('slider-host-events').textContent = JSON.stringify(events);
    }

    /** Performs a host update only when the measured action asks its owner to do so. */
    function changeHost(phase) {
      if (phase !== owner) return;

      const fixture = document.getElementById('slider-tooltip-host-fixture');
      if (fixture.hasAttribute('data-host-armed')) moveHost(true);
    }

    const tooltip = {
      open: mode === 'active' ? undefined : true,
      trigger: action === 'escape' || action === 'click' ? 'click' : 'hover',
      getPopupContainer: provider ? undefined : lookup,
      formatter: value => dynamic ? `Value ${value}` : fixed,
      onOpenChange: open => {
        record(['open', open]);
        if (!open) changeHost('visibility');
      },
      onMouseEnter: owner === 'hover' ? () => {
        record(['hover']);
        changeHost('hover');
      } : undefined
    };
    const props = {
      range: Boolean(mode), defaultValue: initial, tooltip, keyboard,
      marks: action === 'mark' ? { 60: 'Sixty' } : undefined,
      step: action === 'drag' ? 5 : 1,
      onChange: value => {
        record(['change', value]);
        changeHost('change');
      },
      onChangeComplete: value => {
        record(['complete', value]);
        changeHost('complete');
      }
    };

    /** Keeps the props and getter stable while the measurement moves the host. */
    function Fixture() {
      const [value, setValue] = useState(initial);
      const [moved, setMoved] = useState(false);
      moveHost = setMoved;
      return h('section', {
        id: 'slider-tooltip-host-fixture', style: { position: 'fixed', top: 170, left: 100, width: 400 }
      }, h(antd.ConfigProvider, { theme, getPopupContainer: provider ? lookup : undefined },
        h(antd.Slider, { ...props, value: controlled ? value : undefined }),
        (!moved || !removeHost) && h('div', { id: 'slider-host-one', 'data-slider-host': '',
          'data-slider-host-target': moved ? undefined : '' }),
        (moved || !owner) && h('div', { id: 'slider-host-two', 'data-slider-host': '',
          'data-slider-host-target': moved ? '' : undefined })),
      h('button', { id: 'set-slider-value', type: 'button', onClick: () => setValue(mode ? [30, 85] : 55) },
        'Apply value'), h('output', { id: 'slider-host-events' }, '[]'));
    }

    const root = ReactDOM.createRoot(document.querySelector('main'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, profile);
  assert.equal(version, antDesignReactReference.version);
}

/** Records a single action in a fresh page, including the draft and original nodes. */
async function sample(browser, scripts, profile, move) {
  const { locale, timeZone: timezoneId } = antDesignReactReference;
  const page = await browser.newPage({ viewport, locale, timezoneId, reducedMotion: 'reduce' });
  const messages = [];
  page.on('pageerror', error => messages.push(error.message));
  page.on('console', message => {
    if (['warning', 'error'].includes(message.type())) messages.push(message.text());
  });

  // Track tooltip identity through the host change and release the handles.
  async function observeTooltip() {
    const elements = await prepareSliderTooltipHost(page, profile);
    try {
      const before = await readSliderTooltipHost(page, elements);
      if (move) {
        await armSliderTooltipHost(page, profile);
        assert.deepEqual(await readSliderTooltipHost(page, elements), before);
      }

      await useSliderTooltipHost(page, profile);
      const after = await readSliderTooltipHost(page, elements);
      assert.deepEqual(messages, []);
      return { before, after };
    }
    finally {
      await disposeSliderTooltipElements(elements);
    }
  }

  try {
    await mount(page, scripts, profile);
    return await observeTooltip();
  }
  finally {
    await page.close();
  }
}

/** Requires matching repeats for the same host and for a pending host change. */
async function capture(browser, scripts, profile) {
  try {
    const stationary = await sample(browser, scripts, profile, false);
    const retargeted = await sample(browser, scripts, profile, true);
    assert.deepEqual(await sample(browser, scripts, profile, false), stationary);
    assert.deepEqual(await sample(browser, scripts, profile, true), retargeted);
    return { id: profile.id, stationary, retargeted };
  }
  catch (error) {
    throw new Error(`Slider tooltip host capture failed for ${profile.id}`, { cause: error });
  }
}

const output = process.argv[2];
assert.ok(output, 'Pass the reference output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const cases = [];
  for (const profile of sliderTooltipHostProfiles) cases.push(await capture(browser, scripts, profile));
  const reference = { ...antDesignReactReference, browser: browser.version(), viewport, repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
