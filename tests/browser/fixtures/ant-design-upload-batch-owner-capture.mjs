// Captures which committed owner props Upload reads as a file moves through its batch.
import { strict as assert } from 'node:assert';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import keyboard from '../../reference/ant-design-picker-keyboard-reference.json' with { type: 'json' };
import editor from '../../reference/ant-design-picker-editor-options-reference.json' with { type: 'json' };
import { observeUploadBatchOwner, uploadBatchOwnerCases } from '../upload/upload-batch-owner-driver.ts';

const { version, revision, archives, locale, timeZone } = keyboard.reference;
const { dayjs: dayjsPin } = editor.reference;
const viewport = { width: 1024, height: 720 };

/** Identifies each archive and script passed to the page. */
function digest(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

/** Unpacks a script only after checking the npm archive and its extracted bytes. */
function loadScript({ name, member, sha256, scriptSha256 }) {
  const archive = '.upstream/artifacts/' + name;
  assert.equal(digest(readFileSync(archive)), sha256, archive);
  const bytes = execFileSync('tar', ['-xOzf', archive, member], { maxBuffer: 16 * 1024 ** 2 });
  assert.equal(digest(bytes), scriptSha256, member);
  return bytes.toString();
}

/** Mounts the published Upload with an owner that accepts lists and updates props synchronously. */
async function mount(page, scripts, sample) {
  await page.setContent('<div id="app"></div>');
  for (const content of scripts) await page.addScriptTag({ content });
  const actual = await page.evaluate(sample => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useRef, useState } = React;
    const Widget = sample.drag ? antd.Upload.Dragger : antd.Upload;
    const prepared = sample.id === 'function-data' || sample.id === 'object-data';
    const actionA = Promise.withResolvers();
    const actionB = Promise.withResolvers();
    const dataB = Promise.withResolvers();

    /** Normalizes list items and manual input files to the same observable fields. */
    function fileRecord(file) {
      return [file.name, file.status ?? null];
    }

    /** Renders the inputs and keeps each render's callbacks closed over its revision. */
    function Fixture() {
      const [revision, setRevision] = useState(0);
      const [files, setFiles] = useState([]);
      const [events, setEvents] = useState([]);
      const widget = useRef(null);

      /** Records callbacks without changing the current upload configuration. */
      function record(event) {
        setEvents(previous => [...previous, event]);
      }

      /** Makes the owner update visible before releasing the indicated stage. */
      function release(next, resolve) {
        ReactDOM.flushSync(() => setRevision(next));
        resolve();
      }

      /** Publishes an already prepared batch through the public Upload ref. */
      function runPreparedBatch() {
        const batch = ['a.txt', 'b.txt', 'manual.txt'].map(name => {
          const native = new File([name], name, { type: 'text/plain' });
          const file = Object.assign(native, { uid: name });
          return { file, parsedFile: name === 'manual.txt' ? null : file };
        });
        widget.current.onBatchStart(batch);
      }

      const props = {
        ref: widget, multiple: true, fileList: files, maxCount: !prepared && revision > 0 ? 1 : undefined,
        method: revision ? 'put' : 'post', headers: { 'X-Upload-Owner': String(revision) },
        /** Keeps one manual file, ignores one, and transforms the second payload. */
        beforeUpload(file, batch) {
          record(['before', revision, file.name, batch.map(item => item.name)]);
          if (file.name === 'manual.txt') return false;
          if (file.name === 'skip.txt') return antd.Upload.LIST_IGNORE;
          if (file.name === 'b.txt') {
            const replacement = new File([file], 'ready-b.txt', { type: file.type });
            return replacement;
          }
          return true;
        },
        /** Holds each signing callback independently while the owner changes. */
        async action(file) {
          record(['action', revision, file.name]);
          if (prepared) {
            await (file.name === 'a.txt' ? actionA.promise : actionB.promise);
            record(['signed', revision, file.name]);
          }
          return `/signed/${revision}/${file.name}`;
        },
        /** Holds the second file at its data stage with the chosen owner. */
        data: sample.id === 'object-data' ? { owner: revision } : async file => {
          record(['data', revision, file.name]);
          if (prepared && file.name === 'b.txt') await dataB.promise;
          record(['data-ready', revision, file.name]);
          return { owner: revision };
        },
        /** Changes the limit and listener synchronously inside the first notification. */
        onChange(info) {
          record(['change', revision, ...fileRecord(info.file), info.fileList.map(fileRecord)]);
          ReactDOM.flushSync(() => {
            setFiles(info.fileList);
            if (!prepared && revision === 0 && info.file.name === 'a.txt') setRevision(1);
          });
        },
        /** Captures the live request props and simulates transport without a network call. */
        customRequest(options) {
          record(['request', revision, options.file.name, options.action, options.data?.owner,
            options.method, options.headers?.['X-Upload-Owner']]);
          if (!prepared && revision === 1 && options.file.name === 'a.txt') {
            ReactDOM.flushSync(() => setRevision(2));
          }
        }
      };

      return h('main', { style: { padding: 24 } },
        h('div', { id: 'upload-batch-host' }, h(Widget, props, h('span', null, 'Choose files'))),
        h('button', { type: 'button', id: 'sign-b', onClick: () => release(1, actionB.resolve) }, 'Sign B'),
        h('button', { type: 'button', id: 'sign-a', onClick: () => release(2, actionA.resolve) }, 'Sign A'),
        h('button', { type: 'button', id: 'finish-b-data', onClick: () => release(3, dataB.resolve) }, 'Resolve B data'),
        h('button', { type: 'button', id: 'run-batch', onClick: runPreparedBatch }, 'Publish prepared batch'),
        h('output', { id: 'upload-batch-events', hidden: true }, JSON.stringify(events)),
        h('output', { id: 'upload-batch-list', hidden: true }, JSON.stringify(files.map(fileRecord))));
    }

    const root = ReactDOM.createRoot(document.getElementById('app'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, sample);
  assert.equal(actual, version);
}

/** Records one independent mount and the events from its file picker or public ref. */
async function capture(browser, scripts, sample) {
  const page = await browser.newPage({ viewport, locale, timezoneId: timeZone });
  page.setDefaultTimeout(8_000);
  const diagnostics = [];
  page.on('pageerror', error => diagnostics.push(error.message));
  page.on('console', message => {
    if (['warning', 'error'].includes(message.type())) diagnostics.push(message.text());
  });
  try {
    await mount(page, scripts, sample);
    const steps = await observeUploadBatchOwner(page, sample);
    assert.deepEqual(diagnostics, [], sample.id);
    return { sample, steps };
  }
  finally {
    await page.close();
  }
}

/** Serializes each unprojected callback frame on its own line. */
function formatSample({ sample, steps }) {
  const frames = steps.map(step => '        ' + JSON.stringify(step));
  return `    {\n      "sample": ${JSON.stringify(sample)},\n      "steps": [\n${frames.join(',\n')}\n      ]\n    }`;
}

const output = process.argv[2];
assert.ok(output, 'Pass the output path');
const [react, reactDOM, antd] = archives.map(loadScript);
const dayjs = readFileSync('node_modules/dayjs/dayjs.min.js', 'utf8');
assert.equal(digest(dayjs), dayjsPin.sha256);
const scripts = [react, reactDOM, dayjs, antd];
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
  args: process.platform === 'linux' ? ['--enable-gpu', '--use-angle=vulkan'] : ['--enable-gpu']
});

try {
  const runs = [];
  for (let run = 0; run < 2; run++) {
    const samples = [];
    for (const sample of uploadBatchOwnerCases) samples.push(await capture(browser, scripts, sample));
    runs.push(samples);
  }
  assert.deepEqual(runs[0], runs[1]);
  const reference = { version, revision, rcUpload: '1.1.1', archives, dayjs: dayjsPin, locale,
    timeZone, viewport, browser: browser.version(), repeat: runs.length };
  const header = JSON.stringify(reference, null, 2).replaceAll('\n', '\n  ');
  const samples = runs[0].map(formatSample).join(',\n');
  writeFileSync(output, `{\n  "reference": ${header},\n  "samples": [\n${samples}\n  ]\n}\n`);
}
finally {
  await browser.close();
}
