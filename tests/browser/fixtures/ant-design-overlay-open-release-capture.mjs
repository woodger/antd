// Records visibility handoffs in the official React overlays and Table sort tooltip.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  observeOverlayRelease, overlayReleaseOptions, overlayReleaseOwners, overlayReleaseProfiles
} from '../popup/overlay-open-release-driver.ts';

const { version, locale, timeZone } = antDesignReactReference;
const viewport = { width: 1120, height: 640 };

/** Mounts one owner and exposes the same control switch and editor as the Svelte fixture. */
async function mount(page, scripts, owner, profile) {
  await page.setContent('<main id="mount"></main><output id="release-events" hidden>[]</output>');
  for (const content of scripts) await page.addScriptTag({ content });
  const initial = overlayReleaseOptions(profile, false);
  const updated = overlayReleaseOptions(profile, true);
  const actual = await page.evaluate(({ owner, initial, updated }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useState } = React;
    const { ConfigProvider, Popconfirm, Popover, Table, Tooltip } = antd;
    const output = document.getElementById('release-events');
    const events = [];
    const dataSource = [{ key: 'item', amount: 1 }];
    const columns = [{
      key: 'amount',
      title: 'Amount',
      dataIndex: 'amount',
      sorter: (left, right) => left.amount - right.amount
    }];

    /** Reports visibility and sorting notifications in the order received by the owner. */
    function record(event) {
      events.push(event);
      output.textContent = JSON.stringify(events);
    }

    /** Chooses the real overlay component while retaining its trigger across prop updates. */
    function Fixture() {
      const [changed, setChanged] = useState(false);
      const options = {
        ...(changed ? updated : initial),
        rootClassName: 'release-audit',
        onOpenChange: next => record(['request', next]),
        afterOpenChange: next => record(['complete', next])
      };
      const trigger = h('button', { type: 'button', id: 'release-trigger' }, 'Open panel');
      const draft = h('input', {
        id: 'release-draft', 'aria-label': 'Popup draft', defaultValue: 'Initial popup draft'
      });
      let widget;
      if (owner === 'table') {
        widget = h('section', { id: 'release-table' }, h(Table, {
          columns, dataSource, pagination: false, showSorterTooltip: { ...options, title: draft },
          onChange: (_pagination, _filters, sorter) => record(['sort', sorter?.order ?? null])
        }));
      }
      else if (owner === 'tooltip') {
        widget = h(Tooltip, { ...options, title: draft }, trigger);
      }
      else if (owner === 'popover') {
        widget = h(Popover, { ...options, content: draft }, trigger);
      }
      else {
        widget = h(Popconfirm, { ...options, title: draft }, trigger);
      }

      return h(ConfigProvider, { theme: { token: { motion: false } } },
        h('button', { id: 'release-control', type: 'button', onClick: () => setChanged(value => !value) },
          'Change control'), widget);
    }

    const root = ReactDOM.createRoot(document.getElementById('mount'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, { owner, initial, updated });
  assert.equal(actual, version);
}

/** Repeats the ownership transitions in isolated browser pages and rejects diagnostics. */
async function capture(browser, scripts) {
  const owners = {};
  for (const owner of overlayReleaseOwners) {
    const profiles = {};
    for (const profile of overlayReleaseProfiles) {
      const page = await browser.newPage({ viewport, locale, timezoneId: timeZone, reducedMotion: 'reduce' });
      page.setDefaultTimeout(6000);
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      page.on('console', message => {
        if (['warning', 'error'].includes(message.type())) errors.push(message.text());
      });
      try {
        await mount(page, scripts, owner, profile);
        profiles[profile] = await observeOverlayRelease(page, owner, profile);
        assert.deepEqual(errors, [], `${owner}/${profile}`);
      }
      catch (error) {
        throw new Error(`${owner}/${profile}`, { cause: error });
      }
      finally {
        await page.close();
      }
    }
    owners[owner] = profiles;
  }
  return owners;
}

const output = process.argv[2];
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
