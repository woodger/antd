// Captures TextArea resize notifications independently from the Svelte implementation.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  observeTextAreaResize, resizeObservationCommands, resizeObservationProfiles, resizeObservationRows,
  resizeObservationStyle, resizeObservationText, resizeObservationViewport
} from '../input/textarea-resize-observation-driver.ts';

/** Mounts a real TextArea with independently controlled layout, transform, and autosize. */
async function mount(page, scripts, profile) {
  await page.setContent('<main id="mount"></main><output id="resize-observation-events">[]</output>');
  for (const content of scripts) await page.addScriptTag({ content });

  const version = await page.evaluate(({ profile, style: initialStyle, rows, text, commands }) => {
    const h = React.createElement;
    const callbacks = [];
    const log = document.getElementById('resize-observation-events');

    /** Tracks reported dimensions independently of React renders. */
    function readResize({ width, height }) {
      callbacks.push([width, height]);
      log.textContent = JSON.stringify(callbacks);
    }

    /** Exposes owner changes with and without effects on the layout box. */
    function Fixture() {
      const [style, setStyle] = React.useState(initialStyle);
      const [value, setValue] = React.useState(text.short);
      const [autoSize, setAutoSize] = React.useState(profile === 'autosize');
      const actions = {
        scale: () => setStyle(previous => ({ ...previous, transform: 'scale(1.5)' })),
        paint: () => setStyle(previous => ({ ...previous, color: '#153e62' })),
        widen: () => setStyle(previous => ({ ...previous, width: 240 })),
        unscale: () => setStyle(previous => ({ ...previous, transform: undefined })),
        grow: () => setValue(text.long),
        shrink: () => setValue(text.short),
        'toggle-autosize': () => setAutoSize(previous => !previous)
      };

      const controls = commands.map(command => h('button', {
        key: command, type: 'button', 'data-resize-observation': command, onClick: actions[command]
      }, command));
      const editor = h(antd.Input.TextArea, {
        id: 'resize-observation-editor', value, style, autoSize: autoSize ? rows : false,
        onChange: event => setValue(event.target.value), onResize: readResize
      });
      return h(antd.ConfigProvider, { theme: { token: { motion: false } } },
        h('div', null, controls), editor);
    }

    const root = ReactDOM.createRoot(document.getElementById('mount'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, { profile, style: resizeObservationStyle, rows: resizeObservationRows,
    text: resizeObservationText, commands: resizeObservationCommands });
  assert.equal(version, antDesignReactReference.version);
}

/** Repeats the measurement in a fresh browser document for each mode. */
async function capture(browser, scripts) {
  const { locale, timeZone } = antDesignReactReference;
  const profiles = {};
  for (const profile of resizeObservationProfiles) {
    const page = await browser.newPage({ viewport: resizeObservationViewport, locale, timezoneId: timeZone });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) errors.push(message.text());
    });
    try {
      await mount(page, scripts, profile);
      profiles[profile] = await observeTextAreaResize(page);
      assert.deepEqual(errors, []);
    }
    finally {
      await page.close();
    }
  }
  return profiles;
}

const output = process.argv[2];
assert.ok(output, 'Pass an output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const profiles = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), profiles);
  const { version, revision, archives, locale, timeZone } = antDesignReactReference;
  const bundle = archives.find(archive => archive.name === `antd-${version}.tgz`);
  assert.ok(bundle);
  const reference = { version, revision, archiveSha256: bundle.sha256, source: bundle.member,
    repeat: 2, viewport: resizeObservationViewport, locale, timeZone };
  writeFileSync(output, `${JSON.stringify({ reference, profiles }, null, 2)}\n`);
}
finally {
  await browser.close();
}
