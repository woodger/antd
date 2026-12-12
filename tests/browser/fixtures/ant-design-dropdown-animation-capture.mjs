// Records actual CSS motion from the pinned React Dropdown, Table filter, and Tabs More.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  dropdownAnimationCss, dropdownAnimationProfiles, getDropdownAnimationOptions, observeDropdownAnimation
} from '../dropdown/dropdown-animation-driver.ts';

const viewport = { width: 1000, height: 720 };
const { version, locale, timeZone } = antDesignReactReference;

/** Mounts the real delegates with the same controlled visibility and named CSS. */
function mountFixture({ profile, initial, replacement }) {
  const { createElement: h, useRef, useState } = React;
  const { ConfigProvider, Dropdown, Table, Tabs } = antd;
  const rows = [{ key: 'a', value: 'A' }];
  const items = Array.from({ length: 10 }, (_, index) => ({
    key: String(index), label: `Long tab label ${index + 1}`, children: `Panel ${index + 1}`
  }));

  /** Keeps popup option changes separate from the draft and the completion journal. */
  function Fixture() {
    const [open, setOpen] = useState(false);
    const [updated, setUpdated] = useState(false);
    const [completions, setCompletions] = useState([]);
    const portal = useRef(null);
    const options = updated ? replacement : initial;

    /** Logs the settled visibility accepted by the owner. */
    function report(next) {
      setCompletions(previous => [...previous, next]);
    }

    /** The control survives a close for retained panels and resets after disposal. */
    function editor() {
      return h('input', { id: 'animation-editor', 'aria-label': 'Popup draft', defaultValue: 'Initial' });
    }

    const dropdownOptions = {
      ...options, open, rootClassName: 'animation-popup', afterOpenChange: report,
      ...(profile === 'dropdown-portal' ? { getPopupContainer: () => portal.current } : {})
    };

    /** Opens the popup through each public owner's normal delegation path. */
    function component() {
      if (profile === 'table-filter') {
        const columns = [{
          key: 'value', title: 'Value', dataIndex: 'value', filterDropdown: editor,
          filterDropdownProps: dropdownOptions
        }];
        return h(Table, { columns, dataSource: rows, pagination: false });
      }
      if (profile.startsWith('tabs-')) {
        const more = {
          ...options, visible: open, afterOpenChange: report,
          overlayClassName: 'animation-popup', popupRender: editor
        };
        return h(Tabs, { items, more });
      }

      return h(Dropdown, { ...dropdownOptions, trigger: ['click'], popupRender: editor },
        h('button', { id: 'animation-trigger', type: 'button' }, 'Trigger'));
    }

    return h(ConfigProvider, { prefixCls: profile === 'dropdown-provider-prefix' ? 'suite' : undefined },
      h('button', { id: 'animation-open', type: 'button', onClick: () => setOpen(true) }, 'Open'),
      h('button', { id: 'animation-close', type: 'button', onClick: () => setOpen(false) }, 'Close'),
      h('button', { id: 'animation-change', type: 'button', onClick: () => setUpdated(true) }, 'Change motion'),
      h('main', { style: { margin: 120, width: 320 } }, h('div', {
        id: 'animation-portal', ref: portal, style: { transform: 'translateX(25px)' }
      }, component())),
      h('output', { id: 'animation-completions', hidden: true }, JSON.stringify(completions))
    );
  }

  ReactDOM.createRoot(document.querySelector('#root')).render(h(Fixture));
}

/** Captures the independently verified UMD in a fresh standards-mode document. */
async function capture(browser, scripts, profile) {
  const page = await browser.newPage({ viewport, locale, timezoneId: timeZone, reducedMotion: 'no-preference' });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(10000);
  try {
    await page.setContent('<!doctype html><style>body{margin:0}</style><div id="root"></div>');
    for (const content of scripts) {
      await page.addScriptTag({ content });
    }
    assert.deepEqual(await page.evaluate(() => [antd.version, document.compatMode]), [version, 'CSS1Compat']);
    await page.addStyleTag({ content: dropdownAnimationCss });
    await page.evaluate(mountFixture, {
      profile,
      initial: getDropdownAnimationOptions(profile),
      replacement: getDropdownAnimationOptions(profile, true)
    });

    const frames = await observeDropdownAnimation(page, profile);
    assert.deepEqual(errors, [], profile);
    return frames;
  }
  finally {
    await page.close();
  }
}

const output = process.argv[2] ?? new URL('./ant-design-dropdown-animation-reference.json', import.meta.url);
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
const cases = {};
try {

  // Record only reproducible results and identify the failing profile on error.
  async function recordProfile(profile) {
    try {
      const measured = await capture(browser, scripts, profile);
      assert.deepEqual(await capture(browser, scripts, profile), measured);
      cases[profile] = measured;
    }
    catch (error) {
      throw new Error(`Could not record Dropdown animation for ${profile}`, { cause: error });
    }
  }

  for (const profile of dropdownAnimationProfiles) {
    await recordProfile(profile);
  }
}
finally {
  await browser.close();
}

const reference = { ...antDesignReactReference, viewport, repeat: 2 };
const metadata = JSON.stringify(reference, null, 2).replaceAll('\n', '\n  ');
const profiles = Object.entries(cases).map(([key, value]) => `    "${key}": ${JSON.stringify(value)}`);
writeFileSync(output, `{\n  "reference": ${metadata},\n  "cases": {\n${profiles.join(',\n')}\n  }\n}\n`);
