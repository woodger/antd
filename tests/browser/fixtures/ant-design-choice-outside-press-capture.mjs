// Records the outside press protocol of the public choice components in the pinned release.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import { choiceOutsideProfiles, observeChoiceOutsidePress }
  from '../choice-outside-press-driver.ts';
import { pauseOutsidePressClock } from '../popup/overlay-outside-press-driver.ts';

const { version, locale, timeZone } = antDesignReactReference;
const viewport = { width: 940, height: 630 };

/** Mounts the equivalent public field, popup renderer and surrounding surfaces. */
function mountFixture(profile) {
  const { createElement: h, useState } = React;
  const { ConfigProvider, Select, AutoComplete, TreeSelect, Cascader, Tooltip, Slider } = antd;
  const options = [{ value: 'alpha', label: 'Alpha' }, { value: 'beta', label: 'Beta' }];
  const Field = {
    select: Select, 'auto-complete': AutoComplete, 'tree-select': TreeSelect, cascader: Cascader
  }[profile.family];
  const customCascader = profile.family === 'cascader' && profile.editor === 'root';
  const components = profile.editor === 'root' && !customCascader ? { root: 'button' }
    : profile.editor === 'input' ? { input: 'input' } : undefined;

  /** Keeps the initial owner open unless this profile accepts the public request. */
  function Fixture() {
    const [open, setOpen] = useState(true);
    const [events, setEvents] = useState([]);

    /** Records the visibility callback before an accepting owner updates the field. */
    function request(visible) {
      setEvents(previous => [...previous, visible ? 'open' : 'close']);
      if (profile.accept) setOpen(visible);
    }

    const peer = h(Tooltip, { open: true, trigger: [], unique: false,
      getPopupContainer: node => node.ownerDocument.body,
      title: h('button', { type: 'button', id: 'choice-outside-peer' }, 'Tooltip peer')
    }, h('span', null, 'Tooltip trigger'));

    /** The authored button receives its own mousedown without selecting an option. */
    function renderPopup(menu) {
      return h('div', null,
        h('button', {
          type: 'button', id: 'choice-outside-inside', onMouseDown: event => event.preventDefault()
        }, 'Inside'), profile.owned && peer, menu);
    }

    /** Uses an open option list or a selected tag as the neighboring Select target. */
    function renderPeer() {
      if (profile.peer === 'tooltip') return peer;

      const peerOptions = [{ label: 'Other option', value: 'other' }];
      const settings = { options: peerOptions, virtual: false, style: { width: 170 } };
      if (profile.peer === 'selector') {
        return h(Select, {
          ...settings,
          id: 'choice-peer-editor',
          'aria-label': 'Peer selector',
          mode: 'multiple',
          value: ['other'],
          open: false
        });
      }

      return h(Select, {
        ...settings,
        open: true,
        showSearch: false,
        classNames: { popup: { root: 'choice-peer-select' } }
      });
    }

    return h(ConfigProvider, { theme: { token: { motion: false } } },
      h('div', { id: 'choice-outside-stage', style: { margin: '70px 70px' } }, h(Field, {
        ...(profile.family === 'tree-select' ? { treeData: options } : { options }),
        id: 'choice-outside-field', 'aria-label': 'Primary choice', style: { width: 210 },
        open, onOpenChange: request, onBlur: () => setEvents(previous => [...previous, 'blur']),
        showSearch: true, popupRender: renderPopup, components, transitionName: '',
        ...(profile.family !== 'cascader' ? { virtual: false } : {})
      }, customCascader ? h('button', { type: 'button', 'aria-label': 'Primary choice' }, 'Root')
        : undefined)),
      profile.range && h('div', { id: 'choice-outside-range',
        style: {
          position: 'absolute',
          top: 330,
          left: 375,
          width: 220
        }
      }, h(Slider, { range: true, defaultValue: [30, 65], tooltip: { open: false, formatter: null },
        ariaLabelForHandle: ['First', 'Last'] })),
      profile.peer && h('div', {
        id: 'choice-outside-peer-stage',
        style: {
          position: 'absolute',
          top: 270,
          left: 380,
          width: 180
        }
      }, renderPeer()),
      h('div', {
        style: {
          position: 'absolute',
          top: 475,
          left: 380,
          display: 'flex',
          gap: 15
        }
      },
        h('button', {
          type: 'button', id: 'choice-outside-target', onMouseDown: event => event.preventDefault()
        }, 'Outside'),
        h('button', { type: 'button', id: 'choice-outside-focus' }, 'Outside focus')),
      h('output', { id: 'choice-outside-events', hidden: true }, JSON.stringify(events)));
  }

  const root = ReactDOM.createRoot(document.getElementById('root'));
  ReactDOM.flushSync(() => root.render(h(Fixture)));
}

/** Isolates native compatibility events and focus in a fresh context for each profile. */
async function capture(browser, scripts) {
  const cases = {};
  for (const profile of choiceOutsideProfiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId: timeZone, hasTouch: true });
    page.setDefaultTimeout(7500);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) errors.push(message.text());
    });
    try {
      await page.setContent('<!doctype html><main id="root"></main>');
      await pauseOutsidePressClock(page);
      for (const script of scripts) await page.addScriptTag({ content: script });
      assert.equal(await page.evaluate(() => antd.version), version);
      await page.evaluate(mountFixture, profile);
      cases[profile.id] = await observeChoiceOutsidePress(page, profile);
      assert.deepEqual(errors, [], profile.id);
    }
    catch (error) {
      throw new Error('Could not record choice outside press for ' + profile.id, { cause: error });
    }
    finally {
      await page.close();
    }
  }
  return cases;
}

const [output] = process.argv.slice(2);
assert.ok(output, 'Pass the reference output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const cases = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), cases);
  const reference = { ...antDesignReactReference, viewport, browser: browser.version(), repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
