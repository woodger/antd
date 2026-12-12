// Records requests and trigger events when an ellipsis tooltip changes its own owner.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import { lifecycleText } from '../typography/typography-tooltip-lifecycle-driver.ts';

/** Mounts the stock Text with a controlled tooltip whose open request updates the owner. */
function mountText({ update, trigger, text }) {
  const h = React.createElement;

  /** Can remove the text, disable ellipsis, or leave the popup open in its next render. */
  function Owner() {
    const [updated, setUpdated] = React.useState(false);
    const [open, setOpen] = React.useState(false);
    const [events, setEvents] = React.useState([]);

    /** Applies the same update before returning to the initiating DOM event. */
    function requestOpen(next) {
      setEvents(previous => [...previous, ['open', next]]);
      ReactDOM.flushSync(() => {
        setUpdated(true);
        setOpen(next);
      });
    }

    /** Records the native event type delivered to the authored trigger callback. */
    function notifyTrigger(event) {
      const entry = ['trigger', event.type];
      setEvents(previous => [...previous, entry]);
    }

    const tooltip = { title: 'Overflow detail', trigger, open, onOpenChange: requestOpen,
      onClick: notifyTrigger, onContextMenu: notifyTrigger };
    const ellipsis = update === 'disable' && updated ? false : { tooltip };
    const active = update !== 'remove' || !updated;

    return h('section', null,
      h(antd.ConfigProvider, { theme: { token: { motion: false } } }, active &&
        h(antd.Typography.Text, { id: 'owner-text', ellipsis,
          style: { display: 'inline-block', width: 120 } }, text)),
      h('output', { id: 'owner-events' }, JSON.stringify(events)));
  }

  ReactDOM.createRoot(document.querySelector('main')).render(h(Owner));
  return antd.version;
}

/** Runs one pointer action and observes event order, popup content, and trigger lifetime. */
async function capture(browser, scripts, profile) {
  const { locale, timeZone, version } = antDesignReactReference;
  const page = await browser.newPage({ locale, timezoneId: timeZone });
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'warning' || message.type() === 'error') errors.push(message.text());
  });

  try {
    await page.setContent('<!doctype html><main></main>');
    for (const content of scripts) await page.addScriptTag({ content });
    assert.equal(await page.evaluate(mountText, { ...profile, text: lifecycleText }), version);

    const field = page.locator('#owner-text');
    const tooltip = page.getByRole('tooltip');
    const button = profile.trigger === 'contextMenu' ? 'right' : 'left';
    await field.click({ button });

    await tooltip.waitFor({ state: profile.update === 'retain' ? 'visible' : 'hidden' });
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const content = (await tooltip.allTextContents())[0]?.trim() ?? null;
    const output = await page.locator('#owner-events').textContent();
    const events = JSON.parse(output);
    const mounted = await field.count() === 1;

    assert.equal(events.length, 2);
    assert.deepEqual(errors, [], JSON.stringify(profile));
    return { ...profile, mounted, content, events };
  }
  finally {
    await page.close();
  }
}

const profiles = [
  { update: 'remove', trigger: 'click' },
  { update: 'disable', trigger: 'contextMenu' },
  { update: 'retain', trigger: 'click' }
];
const output = process.argv[2] ?? new URL('../../reference/ant-design-typography-tooltip-owner-reference.json', import.meta.url);
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });

try {
  const cases = [];
  for (const profile of profiles) {
    const sample = await capture(browser, scripts, profile);
    assert.deepEqual(await capture(browser, scripts, profile), sample);
    cases.push(sample);
  }

  const reference = { ...antDesignReactReference, browser: browser.version(), repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
