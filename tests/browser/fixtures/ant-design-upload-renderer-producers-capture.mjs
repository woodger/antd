import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { runInContext } from 'node:vm';
import { chromium } from '@playwright/test';
import {
  createUploadRendererFiles, observeUploadRendererProducers,
  uploadRendererListTypes, uploadRendererLocale, uploadRendererViewport
} from '../upload/upload-renderer-producers-driver.ts';
import {
  antDesignReactReference, createAntDesignReactServerContext, loadAntDesignReactScripts
} from './ant-design-react-source.mjs';

/** Mounts the verified Upload with value-producing hooks and React action elements. */
async function mount(page) {
  const version = await page.evaluate(({ initial, replacement, locale }) => {
    const h = React.createElement;
    const theme = { token: { motion: false } };
    const actionsByFile = new Map();

    /** Owns replacements without accepting removal, so both click sequences can be observed. */
    function Owner() {
      const [updated, update] = React.useState(false);
      const [events, setEvents] = React.useState([]);
      const files = updated ? replacement : initial;
      const record = entry => setEvents(events => [...events, entry]);
      const showUploadList = {
        showRemoveIcon: true,
        showDownloadIcon: true,
        extra: file => file.response?.caption ?? 0,
        previewIcon: () => 0,
        downloadIcon: () => h('em', { 'data-authored-graphic': 'download',
          onClick: event => record(`graphic:download:${event.currentTarget.tagName}`) }, 'save'),
        removeIcon: h('em', { 'data-authored-graphic': 'remove',
          onClick: event => record(`graphic:remove:${event.currentTarget.tagName}`) }, 'delete')
      };

      return h('section', { id: 'upload-renderer-producers' },
        h('button', { type: 'button', onClick: () => update(true) }, 'Update controlled files'),
        h('button', { type: 'button', onClick: event => actionsByFile.get('broken')?.preview(event) },
          'Preview current broken file'),
        h('output', { 'data-renderer-events': '' }, JSON.stringify(events)),
        h(antd.ConfigProvider, { theme }, h('div', { style: { width: 640 } }, h(antd.Upload, {
          fileList: files, disabled: updated, listType: 'picture-card', locale, showUploadList,
          iconRender: file => [file.response?.caption, [false, 0]],
          itemRender(origin, file, fileList, actions) {
            actionsByFile.set(file.uid, actions);
            if (file.uid === 'pending') {
              return null;
            }

            const context = fileList.map(entry => entry.uid).join(',');
            const item = file.uid === 'broken' && updated ? file.response?.caption
              : React.cloneElement(origin, { key: 'origin' });
            return [item, [context, false, 0]];
          },
          onDownload: file => record('download:' + file.uid),
          onPreview: file => record('preview:' + file.uid + ':' + file.response?.caption),
          onRemove: file => {
            record('remove:' + file.uid);
            return false;
          }
        }, h('button', { type: 'button' }, 'Choose file')))));
    }

    const root = ReactDOM.createRoot(document.getElementById('mount'));
    ReactDOM.flushSync(() => root.render(h(Owner)));
    return antd.version;
  }, { initial: createUploadRendererFiles(), replacement: createUploadRendererFiles(true),
    locale: uploadRendererLocale });
  assert.equal(version, antDesignReactReference.version);
}

/** Captures callback order even when the finished thumbnail or replacement hides a slot. */
function captureServer() {
  const result = runInContext(`JSON.stringify(${JSON.stringify(uploadRendererListTypes)}.map(listType => {
    const h = React.createElement;
    const files = ${JSON.stringify(createUploadRendererFiles())};
    const calls = [];
    const body = ReactDOMServer.renderToStaticMarkup(h(antd.Upload, {
      fileList: files, listType, disabled: true,
      iconRender(file, kind) { calls.push([file.uid,'icon',kind]); return 0; },
      showUploadList: {
        showRemoveIcon(file) { calls.push([file.uid,'showRemove']); return true; },
        removeIcon(file) { calls.push([file.uid,'remove']); return 0; },
        showDownloadIcon(file) { calls.push([file.uid,'showDownload']); return true; },
        downloadIcon(file) { calls.push([file.uid,'download']); return false; },
        extra(file) { calls.push([file.uid,'extra']); return []; },
        showPreviewIcon(file) { calls.push([file.uid,'showPreview']); return true; },
        previewIcon(file) { calls.push([file.uid,'preview']); return 0; }
      },
      itemRender(origin, file, list, actions) {
        calls.push([file.uid,'item',React.isValidElement(origin),file === files.find(item=>item.uid===file.uid),
          list === files,Object.keys(actions)]);
        if (file.uid === 'pending') return null;
        if (file.uid === 'broken') return [false, 0];
        return origin;
      }
    }));
    return { listType, calls, images: body.match(/\\bant-upload-list-item-image\\b/g)?.length ?? 0,
      containers: body.match(/\\bant-upload-list-item-container\\b/g)?.length ?? 0,
      origins: body.match(/\\bant-upload-list-item-name\\b/g)?.length ?? 0 };
  }))`, createAntDesignReactServerContext());
  return JSON.parse(result);
}

/** Captures the browser interactions without loading the Svelte package. */
async function capture(browser, scripts) {
  const { locale, timeZone } = antDesignReactReference;
  const page = await browser.newPage({ viewport: uploadRendererViewport, locale, timezoneId: timeZone });
  page.setDefaultTimeout(8000);
  const diagnostics = [];
  page.on('pageerror', error => diagnostics.push(error.message));
  page.on('console', message => {
    if (['warning', 'error'].includes(message.type())) diagnostics.push(message.text());
  });

  try {
    await page.setContent('<main id="mount"></main>');
    for (const content of scripts) await page.addScriptTag({ content });

    await mount(page);
    const frames = await observeUploadRendererProducers(page);
    assert.deepEqual(diagnostics, []);
    return frames;
  }
  catch (error) {
    throw new Error(`React Upload renderer capture failed: ${diagnostics.join('\n')}`, { cause: error });
  }
  finally {
    await page.close();
  }
}

const output = process.argv[2];
assert.ok(output, 'Pass the output path');
const ssr = captureServer();
assert.deepEqual(captureServer(), ssr);
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const frames = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), frames);
  const reference = { ...antDesignReactReference, repeat: 2,
    viewport: uploadRendererViewport, browser: browser.version() };
  writeFileSync(output, JSON.stringify({ reference, ssr, frames }, null, 2) + '\n');
}
finally {
  await browser.close();
}
