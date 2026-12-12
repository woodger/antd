// Captures stock React Anchor when an initiating click replaces the link's public props.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  anchorNavigationItems, anchorNavigationProfiles, anchorNavigationSections,
  observeAnchorNavigationOwner
} from '../anchor/anchor-navigation-owner-driver.ts';

/** Mounts the published component using the same link revisions and scroll sections. */
function mountAnchor({ update, original, updated, sections }) {
  const h = React.createElement;

  /** Preserves the keyed link until the observer explicitly tests full removal. */
  function Owner() {
    const [mounted, setMounted] = React.useState(true);
    const [revision, setRevision] = React.useState(0);
    const [events, setEvents] = React.useState([]);
    const scroller = React.useRef(null);

    /** Re-renders the owner synchronously inside the initiating handler. */
    function updateOwner() {
      ReactDOM.flushSync(() => {
        setRevision(revision + 1);
        if (update === 'remove') setMounted(false);
      });
    }

    /** Captures the clicked fragment and updates the owner for the pointer callback profiles. */
    function onClick(event, { href }) {
      setEvents(previous => [...previous, ['click', revision, href]]);
      if (revision === 0 && update !== 'change') {
        if (update === 'cancel') event.preventDefault();
        updateOwner();
      }
    }

    /** Records the raw active href and, in the change profile, replaces the link mid-click. */
    function onChange(href) {
      if (href) setEvents(previous => [...previous, ['change', revision, href]]);
      if (revision === 0 && update === 'change' && href === original[0].href) updateOwner();
    }

    return h('section', null,
      mounted && h(antd.Anchor, {
        affix: false, items: revision ? updated : original,
        getContainer: () => scroller.current, onChange, onClick
      }),
      h('div', { id: 'anchor-navigation-scroll', ref: scroller, style: { height: 120, overflow: 'auto' } },
        h('div', { style: { height: 1000, position: 'relative' } }, sections.map(({ id, top }) =>
          h('div', { key: id, id, style: { position: 'absolute', top, height: 24 } }, id)))),
      h('output', { id: 'anchor-navigation-events' }, JSON.stringify(events)));
  }

  ReactDOM.createRoot(document.querySelector('main')).render(h(Owner));
  return antd.version;
}

/** Captures on a normal same-origin history entry served locally by Playwright. */
async function capture(browser, scripts, update) {
  const { locale, timeZone, version } = antDesignReactReference;
  const page = await browser.newPage({ locale, timezoneId: timeZone });
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'warning' || message.type() === 'error') errors.push(message.text());
  });

  try {
    await page.route('https://anchor-owner.test/**', route => route.fulfill({
      contentType: 'text/html', body: '<!doctype html><link rel="icon" href="data:,"><main></main>'
    }));
    await page.goto('https://anchor-owner.test/');
    for (const content of scripts) await page.addScriptTag({ content });
    const actual = await page.evaluate(mountAnchor, {
      update, original: anchorNavigationItems(update, 0), updated: anchorNavigationItems(update, 1),
      sections: anchorNavigationSections
    });
    assert.equal(actual, version);

    const observation = await observeAnchorNavigationOwner(page, update);
    assert.deepEqual(errors, [], update);
    return { update, ...observation };
  }
  finally {
    await page.close();
  }
}

const output = process.argv[2] ?? new URL('../../reference/ant-design-anchor-navigation-owner-reference.json', import.meta.url);
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });

try {
  const cases = [];
  for (const update of anchorNavigationProfiles) {
    const sample = await capture(browser, scripts, update);
    assert.deepEqual(await capture(browser, scripts, update), sample);
    cases.push(sample);
  }

  const reference = { ...antDesignReactReference, browser: browser.version(), repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
