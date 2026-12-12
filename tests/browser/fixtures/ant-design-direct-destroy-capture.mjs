// Compares the native draft editor with the lifetime chosen by the real React Trigger.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  describeDirectDestroy, directDestroyMotion, directDestroyMotionOptions, directDestroyNamedCss,
  directDestroyOptions, directDestroyProfiles, observeDirectDestroy, reportNamedDestroyMotion
} from '../popup/direct-destroy-driver.ts';

const viewport = { width: 960, height: 720 };
const { version, locale, timeZone } = antDesignReactReference;

/** Mounts each original delegate with the same controlled open, author label, and editor. */
function mountFixture(profile) {
  const { createElement: h, useEffect, useState } = React;
  const { Avatar, ConfigProvider, Popconfirm, Popover, Slider, Tooltip, Typography } = antd;
  const sample = globalThis.describeDirectDestroy(profile);

  /** Controls the props without replacing the component under test. */
  function Fixture() {
    const [open, setOpen] = useState(true);
    const [force, setForce] = useState(sample.forced);
    const [switched, setSwitched] = useState(false);
    const [label, setLabel] = useState('Initial payload');
    const [events, setEvents] = useState([]);

    /** Appends completion and phase events while the owner keeps visibility controlled. */
    function report(entry) {
      setEvents(previous => [...previous, entry]);
    }

    useEffect(() => {
      if (!sample.named) {
        return;
      }

      /** Records only the animations of the tested surface. */
      function onAnimationStart(event) {
        globalThis.reportNamedDestroyMotion(event, report);
      }

      window.addEventListener('animationstart', onAnimationStart);
      return () => window.removeEventListener('animationstart', onAnimationStart);
    }, []);

    const options = {
      ...globalThis.directDestroyOptions(profile, force, switched),
      open,
      unique: sample.shared,
      rootClassName: 'direct-destroy-panel',
      mouseEnterDelay: 0,
      mouseLeaveDelay: 0,
      ...globalThis.directDestroyMotionOptions(profile, report)
    };
    const trigger = h('button', { id: 'direct-destroy-trigger', type: 'button' }, 'Trigger');
    const editor = h('input', {
      key: 'editor', id: 'direct-destroy-editor', 'aria-label': 'Popup draft', defaultValue: 'Initial'
    });
    const payload = [label, editor];

    /** Updates lifetime and the next payload while the panel is hidden. */
    function dispose() {
      setForce(false);
      setSwitched(true);
      setLabel('Updated payload');
    }

    /** Uses the same entry point by which each component passes the props to the Trigger. */
    function renderComponent() {
      switch (sample.family) {
        case 'popover': return h(Popover, { ...options, title: label, content: editor }, trigger);
        case 'popconfirm': return h(Popconfirm, { ...options, title: label, description: editor }, trigger);
        case 'slider': return h(Slider, {
          defaultValue: 42, tooltip: { ...options, formatter: () => payload }, style: { width: 300 }
        });
        case 'typography': return h(Typography.Text, {
          id: 'direct-destroy-ellipsis', style: { width: 100 },
          ellipsis: { tooltip: { ...options, title: payload } }
        }, 'Text that overflows the available width');
        case 'avatar': return h(Avatar.Group, {
          max: { count: 1, popover: { ...options, title: label, content: editor } }
        }, h(Avatar, { key: 'a' }, 'A'), h(Avatar, { key: 'b' }, 'B'));
        default: return h(Tooltip, { ...options, title: payload }, trigger);
      }
    }

    return h(ConfigProvider, { theme: { token: { motion: sample.motion } } },
      h('main', { style: { padding: 120 } },
        h(Tooltip.UniqueProvider, null, renderComponent()),
        h('button', { id: 'direct-destroy-toggle', onClick: () => setOpen(value => !value) }, 'Toggle'),
        h('button', { id: 'direct-destroy-dispose', onClick: dispose }, 'Dispose'),
        h('button', { id: 'direct-destroy-force', onClick: () => setForce(true) }, 'Force render'),
        h('output', { id: 'direct-destroy-motion', hidden: true }, JSON.stringify(events))
      )
    );
  }

  ReactDOM.createRoot(document.getElementById('root')).render(h(Fixture));
}

/** Records one isolated browser mount of the verified upstream release. */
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
    assert.equal(await page.evaluate(() => antd.version), version);
    assert.equal(await page.evaluate(() => document.compatMode), 'CSS1Compat');
    if (describeDirectDestroy(profile).named) {
      await page.addStyleTag({ content: directDestroyNamedCss });
    }
    const functions = [
      describeDirectDestroy, directDestroyOptions, directDestroyMotion, directDestroyMotionOptions,
      reportNamedDestroyMotion
    ];
    for (const fn of functions) {
      await page.addScriptTag({ content: `globalThis.${fn.name} = ${fn.toString()}` });
    }
    await page.evaluate(mountFixture, profile);
    const measured = await observeDirectDestroy(page, profile);
    assert.deepEqual(errors, [], profile);
    return measured;
  }
  finally {
    await page.close();
  }
}

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
const cases = {};
try {
  const scripts = loadAntDesignReactScripts();

  // Record only reproducible results and identify the failing profile on error.
  async function recordProfile(profile) {
    try {
      const first = await capture(browser, scripts, profile);
      assert.deepEqual(await capture(browser, scripts, profile), first);
      cases[profile] = first;
    }
    catch (error) {
      throw new Error(`Could not capture the Trigger lifetime for ${profile}`, { cause: error });
    }
  }

  for (const profile of directDestroyProfiles) {
    await recordProfile(profile);
  }
}
finally {
  await browser.close();
}

const reference = { ...antDesignReactReference, viewport, repeat: 2 };
const output = process.argv[2] ?? new URL('./ant-design-direct-destroy-reference.json', import.meta.url);
writeFileSync(output, `${JSON.stringify({ reference, cases }, null, 2)}\n`);
