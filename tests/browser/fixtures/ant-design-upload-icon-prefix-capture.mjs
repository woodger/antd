// Captures Upload's glyphs, authored Dragger styles, and an active custom request in React.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  observeUploadIcons, uploadIconFiles, uploadIconListTypes, uploadIconLocale,
  uploadIconProfiles, uploadIconSavedFile, uploadIconTheme
} from '../upload/upload-icon-prefix-driver.ts';

const viewport = { width: 1180, height: 1140 };

/** Mounts each list type beside a real pending request with an owner-controlled transport. */
async function mount(page, scripts, profile) {
  await page.setContent('<div id="mount"></div>');
  for (const content of scripts) {
    await page.addScriptTag({ content });
  }

  const version = await page.evaluate(({ profile, files, listTypes, locale, saved, theme }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useRef, useState } = React;
    const { ConfigProvider, Upload } = antd;
    const prefixCls = profile.id === 'local' ? profile.upload : undefined;
    const showUploadList = { showPreviewIcon: true, showDownloadIcon: true, showRemoveIcon: true };
    const isImageUrl = file => file.type === 'image/png';

    /** Holds the same request and controls while the provider's icon value changes. */
    function Fixture() {
      const [namespace, setNamespace] = useState('glyph');
      const [events, setEvents] = useState([]);
      const request = useRef(null);

      /** Records owner callbacks in order, including any abort during a prefix update. */
      function record(event) {
        setEvents(events => [...events, event]);
      }

      /** Substitutes a held request for XHR while retaining the public success callback. */
      function customRequest(options) {
        request.current = options;
        record(`request:${options.file.name}`);
        return { abort: () => record(`abort:${options.file.name}`) };
      }

      /** Records the removal action while leaving the file in the list. */
      function remove(file) {
        record(`remove:${file.name}`);
        return false;
      }

      const dragIcon = h('p', { className: `${profile.upload}-drag-icon` },
        h('span', { 'data-upload-icon-dragger': true, className: namespace }, '+'));
      const lists = listTypes.map(listType => h('section', { id: `upload-icons-${listType}`, key: listType },
        h(Upload, { prefixCls, listType, fileList: files, isImageUrl, showUploadList, locale,
          onRemove: remove, onDownload: file => record(`download:${file.name}`),
          onPreview: file => record(`preview:${file.name}`) })));

      return h('main', { 'data-upload-icon-namespace': namespace },
        h('input', { 'aria-label': 'Upload icon prefix', defaultValue: 'glyph',
          onInput: event => setNamespace(event.currentTarget.value) }),
        h('output', { id: 'upload-icon-events' }, JSON.stringify(events)),
        h('button', { id: 'upload-icons-finish', type: 'button',
          onClick: () => request.current?.onSuccess?.({ ok: true }) }, 'Finish icon upload'),
        h(ConfigProvider, { prefixCls: profile.root, direction: profile.direction,
          iconPrefixCls: namespace, theme },
        h(ConfigProvider, { iconPrefixCls: '' },
          ...lists,
          h('section', { id: 'upload-icons-live' }, h(Upload, {
            prefixCls, defaultFileList: [saved], customRequest, locale, multiple: true,
            onChange: ({ file }) => record(`change:${file.status}:${file.name}`), onRemove: remove
          }, h('button', { type: 'button' }, 'Select icon file'))),
          h(Upload.Dragger, { prefixCls, showUploadList: false, openFileDialogOnClick: false }, dragIcon),
          h(Upload.Dragger, { prefixCls, showUploadList: false, disabled: true }, dragIcon)),
        h(ConfigProvider, { iconPrefixCls: 'anticon' },
          h('section', { id: 'upload-icons-reset' }, h(Upload, {
            prefixCls, fileList: [saved], showUploadList: { showRemoveIcon: false }
          })))));
    }

    const root = ReactDOM.createRoot(document.getElementById('mount'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, { profile, files: uploadIconFiles, listTypes: uploadIconListTypes, locale: uploadIconLocale,
    saved: uploadIconSavedFile, theme: uploadIconTheme });
  assert.equal(version, antDesignReactReference.version);
}

/** Measures each owner in a fresh page so CSS caches belong to that namespace. */
async function capture(browser, scripts) {
  const { locale, timeZone: timezoneId } = antDesignReactReference;
  const cases = {};
  for (const profile of uploadIconProfiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId });
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['error', 'warning'].includes(message.type())) errors.push(message.text());
    });

    try {
      await mount(page, scripts, profile);
      cases[profile.id] = await observeUploadIcons(page, profile.upload);
      assert.deepEqual(errors, [], profile.id);
    }
    catch (error) {
      throw new Error(profile.id, { cause: error });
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
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
  args: process.platform === 'linux' ? ['--enable-gpu', '--use-angle=vulkan'] : ['--enable-gpu']
});
try {
  const cases = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), cases);
  for (const sample of Object.values(cases)) assert.deepEqual(sample, cases.canonical);
  const reference = { ...antDesignReactReference, viewport, repeat: 2, profiles: uploadIconProfiles };
  writeFileSync(output, JSON.stringify({ reference, result: cases.canonical }, null, 2) + '\n');
}
finally {
  await browser.close();
}
