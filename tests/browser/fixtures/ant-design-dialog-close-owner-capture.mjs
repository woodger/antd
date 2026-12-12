// Captures the callback of the React render whose close button initiated dismissal.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';

/** Mounts the stock dialog with a close listener that changes the owner synchronously. */
function mountDialog({ component, owner }) {
  const h = React.createElement;
  const drawer = component === 'drawer';

  /** Captures the revision associated with each rendered callback. */
  function Owner() {
    const [open, setOpen] = React.useState(true);
    const [mounted, setMounted] = React.useState(true);
    const [revision, setRevision] = React.useState(0);
    const [events, setEvents] = React.useState([]);

    /** Records the close and applies the same owner change before the event returns. */
    function close(event) {
      const entry = drawer ? ['drawer-close', revision, event.type] : ['modal-cancel', revision];
      setEvents(previous => [...previous, entry]);
      ReactDOM.flushSync(() => {
        setOpen(false);
        setRevision(revision + 1);
        if (owner === 'remove') setMounted(false);
      });
    }

    /** Reports the ordinary Modal's second callback from the initiating render. */
    function modalClose() {
      setEvents(previous => [...previous, ['modal-close', revision]]);
    }

    const dialog = drawer
      ? h(antd.Drawer, { title: 'Drawer', open, onClose: close })
      : h(antd.Modal, { title: 'Modal', open, onCancel: close, closable: { onClose: modalClose } });
    return h('section', { 'data-revision': revision },
      h(antd.ConfigProvider, { theme: { token: { motion: false } } }, mounted && dialog),
      h('output', { id: 'events' }, JSON.stringify(events)));
  }

  ReactDOM.createRoot(document.querySelector('main')).render(h(Owner));
}

/** Records a close in a new page without carrying state from another case. */
async function capture(browser, scripts, profile) {
  const { locale, timeZone, version } = antDesignReactReference;
  const page = await browser.newPage({ locale, timezoneId: timeZone });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error' || message.type() === 'warning') errors.push(message.text());
  });

  try {
    await page.setContent('<!doctype html><main></main>');
    for (const content of scripts) await page.addScriptTag({ content });
    assert.equal(await page.evaluate(() => antd.version), version);
    await page.evaluate(mountDialog, profile);

    const dialog = page.getByRole('dialog');
    await dialog.getByRole('button', { name: 'Close', exact: true }).click();
    await dialog.waitFor({ state: 'hidden' });
    await page.waitForFunction(() => document.querySelector('main section')?.dataset.revision === '1');
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));

    assert.deepEqual(errors, [], JSON.stringify(profile));
    return { ...profile, events: JSON.parse(await page.locator('#events').textContent()) };
  }
  finally {
    await page.close();
  }
}

const output = process.argv[2] ?? new URL('../../reference/ant-design-dialog-close-owner-reference.json', import.meta.url);
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });

try {
  const cases = [];
  for (const component of ['drawer', 'modal']) {
    for (const owner of ['replace', 'remove']) {
      const profile = { component, owner };
      const sample = await capture(browser, scripts, profile);
      assert.deepEqual(await capture(browser, scripts, profile), sample);
      cases.push(sample);
    }
  }

  const reference = { ...antDesignReactReference, repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
