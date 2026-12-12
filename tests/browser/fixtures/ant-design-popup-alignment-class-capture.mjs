// Captures class resolution from the official React wrappers and the delegated Trigger.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  alignmentClassOffset, alignmentClassPlacements, alignmentClassProfiles, alignmentClassViewport,
  describeAlignmentClass, getAlignmentClassProfile, observeAlignmentClass
} from '../popup/popup-alignment-class-driver.ts';

const { version, revision, archives, dayjs, locale, timeZone } = antDesignReactReference;
const viewport = alignmentClassViewport;

/** Mounts the requested wrapper with its normal popup entry point. */
function mountFixture({ sample, builtinPlacements, offset }, describe) {
  const { createElement: h, useState } = React;
  const {
    Avatar, ConfigProvider, Dropdown, Popconfirm, Popover, Slider, Tabs, Tooltip, Typography
  } = antd;
  const items = Array.from({ length: 8 }, (_, index) => ({
    key: String(index), label: 'Overflow tab ' + index
  }));
  const copy = 'A narrow text column needs an ellipsis when its content is too long. '.repeat(4);
  const resolvers = Object.fromEntries(['first', 'second', 'third'].map(name => [
    name, align => describe(align, name)
  ]));

  /** Supplies a stable custom portal without changing the popup's class list. */
  function getPopupContainer() {
    return document.getElementById('probe-align-portal');
  }

  /** Gives the panel enough height for the placement to flip near the top edge. */
  function content() {
    return h('div', { style: { minHeight: 72 } }, 'Alignment label');
  }

  /** Changes only the current owner props while the popup retains its alignment state. */
  function Fixture() {
    const [open, setOpen] = useState(false);
    const [moved, setMoved] = useState(false);
    const [resolver, setResolver] = useState(sample.late ? '' : 'first');
    const options = {
      open, placement: 'top', forceRender: true, arrow: false, trigger: ['click'],
      mouseEnterDelay: 0, mouseLeaveDelay: 0, unique: sample.shared,
      rootClassName: 'probe-align-panel',
      getPopupContainer: sample.shared ? undefined : getPopupContainer,
      getPopupClassNameFromAlign: resolvers[resolver],
      ...(sample.custom ? { builtinPlacements, align: offset } : {})
    };

    /** Preserves the public forwarding path for each owner. */
    function owner() {
      const button = h('button', { type: 'button' }, 'Alignment trigger');
      switch (sample.family) {
        case 'dropdown':
          return h(Dropdown, { ...options, transitionName: '', popupRender: content }, button);
        case 'tabs':
          return h(Tabs, {
            items, style: { width: 185 }, classNames: { popup: { root: 'probe-align-panel' } },
            more: { ...options, visible: open, transitionName: '', popupRender: content }
          });
        case 'popover':
          return h(Popover, { ...options, content: content() }, button);
        case 'popconfirm':
          return h(Popconfirm, { ...options, title: 'Confirm', description: content() }, button);
        case 'typography':
          return h(Typography.Paragraph, {
            id: 'probe-align-type',
            style: { width: 142 }, ellipsis: { rows: 1, tooltip: { ...options, title: content() } }
          }, copy);
        case 'slider':
          return h(Slider, { style: { width: 225 }, defaultValue: 17,
            tooltip: { ...options, formatter: content } });
        case 'avatar':
          return h(Avatar.Group, { max: { count: 1, popover: { ...options, content: content() } } },
            h(Avatar, { key: 'a' }, 'A'), h(Avatar, { key: 'b' }, 'B'));
        default:
          return h(Tooltip, { ...options, title: content() }, button);
      }
    }

    const widget = owner();
    return h(ConfigProvider, { theme: { token: { motion: false } } },
      h('div', { style: { position: 'fixed', left: 500, top: 0 } },
        h('button', { id: 'probe-align-open', onClick: () => setOpen(true) }, 'Open'),
        h('button', { id: 'probe-align-close', onClick: () => setOpen(false) }, 'Close'),
        h('button', { id: 'probe-align-move', onClick: () => setMoved(true) }, 'Move'),
        h('button', { id: 'probe-align-replace', onClick: () => setResolver('second') }, 'Replace'),
        h('button', { id: 'probe-align-hidden', onClick: () => setResolver('third') }, 'Replace closed'),
        h('button', { id: 'probe-align-clear', onClick: () => setResolver('') }, 'Clear')
      ),
      h('div', { id: 'probe-align-stage', style: {
        position: 'absolute', left: 148, top: moved ? 8 : 260
      } }, sample.shared ? h(Tooltip.UniqueProvider, null, widget) : widget),
      h('div', { id: 'probe-align-portal' })
    );
  }
  const target = document.getElementById('root');
  ReactDOM.flushSync(() => ReactDOM.createRoot(target).render(h(Fixture)));
}

/** Records each profile in a new page with the same viewport and no page errors. */
async function capture(browser, scripts, profiles) {
  const cases = {};
  for (const profile of profiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId: timeZone, reducedMotion: 'reduce' });
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['error', 'warning'].includes(message.type())) errors.push(message.text());
    });

    try {
      await page.setContent('<main id="root"></main>');
      for (const content of scripts) await page.addScriptTag({ content });
      assert.equal(await page.evaluate(() => antd.version), version);
      const inputs = {
        sample: getAlignmentClassProfile(profile),
        builtinPlacements: alignmentClassPlacements,
        offset: alignmentClassOffset
      };
      await page.addScriptTag({
        content: `(${mountFixture})(${JSON.stringify(inputs)}, (${describeAlignmentClass}));`
      });
      cases[profile] = await observeAlignmentClass(page, profile);
      assert.deepEqual(errors, [], profile);
    }
    catch (error) {
      throw new Error(`Could not capture ${profile}`, { cause: error });
    }
    finally {
      await page.close();
    }
  }
  return cases;
}

const [path, ...selected] = process.argv.slice(2);
assert.ok(path, 'Pass the reference output path');
const profiles = selected.length ? selected : alignmentClassProfiles;
assert.ok(profiles.every(profile => alignmentClassProfiles.includes(profile)));
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const cases = await capture(browser, scripts, profiles);
  assert.deepEqual(await capture(browser, scripts, profiles), cases);
  const reference = { version, revision, archives, dayjs, viewport, locale, timeZone,
    browser: browser.version(), repeat: 2 };
  writeFileSync(path, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
