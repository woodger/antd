// Records calculated durations for Modal and the shared Tooltip background in Ant Design React.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  layerDurationProfiles, layerDurationTheme, observeLayerDurations
} from '../motion/layer-motion-duration-driver.ts';

const viewport = { width: 1000, height: 680 };

/** Drives both Modal requests and renders two owners of the React Tooltip background. */
function mountFixture(theme) {
  const { createElement: h, useState } = React;
  const { ConfigProvider, Modal, Tooltip } = antd;

  /** Places each tooltip over a distinct trigger so switching owners moves the background. */
  function tooltipOwner(id, title, label, style) {
    return h(Tooltip, { title, rootClassName: 'layer-duration-tooltip', mouseEnterDelay: 0 },
      h('button', { id, style }, label));
  }

  /** Keeps the provider active while replacing the Modal panel or switching tooltip owners. */
  function Fixture() {
    const [open, setOpen] = useState(false);
    const [events, setEvents] = useState([]);
    const modal = h(Modal, {
      open, getContainer: false, destroyOnHidden: true, title: 'Duration dialog', footer: null,
      rootClassName: 'duration-modal-root', classNames: { mask: 'duration-modal-mask' },
      afterOpenChange: visible => setEvents(previous => [...previous, visible])
    }, h('div', { id: 'layer-duration-modal-content' },
      h('button', { id: 'layer-duration-close', onClick: () => setOpen(false) }, 'Close dialog')));
    const tooltips = h(Tooltip.UniqueProvider, null,
      tooltipOwner('layer-duration-first', 'First tooltip', 'First trigger'),
      tooltipOwner('layer-duration-second', 'Second tooltip', 'Second trigger', { marginLeft: 160 }));

    return h('section', { style: { '--layer-motion-time': '400ms', margin: '160px 90px' } },
      h(ConfigProvider, { theme },
        h('button', { id: 'layer-duration-open', onClick: () => setOpen(true) }, 'Open dialog'),
        h('output', { id: 'layer-duration-events', hidden: true }, JSON.stringify(events)),
        modal, tooltips));
  }

  ReactDOM.flushSync(() => ReactDOM.createRoot(document.querySelector('#root')).render(h(Fixture)));
  return antd.version;
}

/** Uses an isolated document so variable resolution and unique ownership remain independent. */
async function capture(browser, scripts) {
  const { locale, timeZone: timezoneId } = antDesignReactReference;
  const cases = {};
  for (const profile of layerDurationProfiles) {
    const page = await browser.newPage({
      viewport, locale, timezoneId, reducedMotion: 'no-preference'
    });
    page.setDefaultTimeout(5000);
    const messages = [];
    page.on('pageerror', error => messages.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) messages.push(message.text());
    });
    try {
      await page.setContent('<div id="root"></div>');
      for (const content of scripts) await page.addScriptTag({ content });
      const version = await page.evaluate(mountFixture, layerDurationTheme(profile));
      assert.equal(version, antDesignReactReference.version);
      cases[profile] = await observeLayerDurations(page);
      assert.deepEqual(messages, [], profile);
    }
    finally {
      await page.close();
    }
  }
  return cases;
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
