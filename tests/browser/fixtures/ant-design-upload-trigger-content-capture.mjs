// Captures the published Upload and Dragger while the owner changes children.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  observeUploadTriggerContent, triggerContentValues, uploadTriggerContentPhases,
  uploadTriggerContentProfiles, uploadTriggerContentViewport
} from '../upload/upload-trigger-content-driver.ts';

/** Mounts the official components with a label, draft editor and controlled content. */
async function mount(page, scripts, profile) {
  await page.setContent('<main id="mount"></main>');
  for (const content of scripts) {
    await page.addScriptTag({ content });
  }

  const version = await page.evaluate(({ profile, phases, values }) => {
    const { React, ReactDOM, antd } = window;
    const { ConfigProvider, Upload } = antd;
    const Widget = profile.drag ? Upload.Dragger : Upload;
    const h = React.createElement;
    const word = h('strong', { key: 'file', 'data-upload-trigger-part': 'file' }, 'file');
    const composed = ['Choose ', [word, ' ', [false, null, 0]]];

    /** Updates children and leaves the Upload component at the same position. */
    function App() {
      const [index, setIndex] = React.useState(0);
      const phase = phases[index];
      const children = phase === 'composed' || phase === 'drop-only' || phase === 'disabled'
        ? composed : values[phase];
      const style = {
        ...(profile.drag ? { height: 128 } : {}),
        ...(phase === 'zero-displayed' ? { display: 'block' } : {})
      };
      const props = {
        id: 'attachment-picker', prefixCls: profile.prefix, listType: profile.listType,
        showUploadList: profile.list, style,
        hasControlInside: false, disabled: phase === 'disabled',
        openFileDialogOnClick: phase !== 'drop-only', beforeUpload: () => false
      };

      return h('section', { id: 'upload-trigger-content', 'data-phase': phase },
        h('button', { type: 'button', onClick: () => setIndex(index + 1) }, 'Update trigger content'),
        h('label', { htmlFor: 'attachment-picker' }, 'Attachment'),
        h('input', { 'aria-label': 'Trigger draft' }),
        h(ConfigProvider, { theme: { token: { motion: false } } },
          h('div', { style: { width: 400 } }, h(Widget, props, children))));
    }

    const root = ReactDOM.createRoot(document.querySelector('#mount'));
    ReactDOM.flushSync(() => root.render(h(App)));
    return antd.version;
  }, { profile, phases: uploadTriggerContentPhases, values: triggerContentValues });
  assert.equal(version, antDesignReactReference.version);
}

/** Compares a profile in an isolated page and checks for console diagnostics. */
async function capture(browser, scripts, profile) {
  const { locale, timeZone } = antDesignReactReference;
  const page = await browser.newPage({ viewport: uploadTriggerContentViewport, locale, timezoneId: timeZone });
  page.setDefaultTimeout(6_000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (['warning', 'error'].includes(message.type())) errors.push(message.text());
  });
  try {
    await mount(page, scripts, profile);
    const observed = await observeUploadTriggerContent(page, profile);
    assert.deepEqual(errors, [], profile.id);
    return { profile: profile.id, ...observed };
  }
  finally {
    await page.close();
  }
}

const output = process.argv[2];
assert.ok(output, 'Pass the output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
  args: process.platform === 'linux' ? ['--enable-gpu', '--use-angle=vulkan'] : ['--enable-gpu']
});
try {
  const runs = [];
  for (let repeat = 0; repeat < 2; repeat++) {
    const cases = [];
    for (const profile of uploadTriggerContentProfiles) {
      cases.push(await capture(browser, scripts, profile));
    }
    runs.push(cases);
  }

  assert.deepEqual(runs[0], runs[1]);
  const reference = { ...antDesignReactReference, browser: browser.version(),
    viewport: uploadTriggerContentViewport, repeat: runs.length };
  const header = JSON.stringify(reference, null, 2).replaceAll('\n', '\n  ');
  const cases = runs[0].map(entry => '    ' + JSON.stringify(entry)).join(',\n');
  writeFileSync(output, '{\n  "reference": ' + header + ',\n  "cases": [\n' + cases + '\n  ]\n}\n');
}
finally {
  await browser.close();
}
