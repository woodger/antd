// Measures Upload list content in the published Ant Design build.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  createContentFiles, observeUploadListContent, updateContentFiles, uploadListContentPhases,
  uploadListContentProfiles, uploadListContentViewport, uploadListStaticContent
} from '../upload/upload-list-content-driver.ts';

/** Mounts the official Upload or Dragger with the same file data and owner actions. */
async function mount(page, scripts, profile) {
  await page.setContent('<main id="mount"></main>');
  for (const content of scripts) {
    await page.addScriptTag({ content });
  }

  const initialFiles = createContentFiles();
  const version = await page.evaluate(({ profile, phases, staticContent, initialFiles, updatedFiles }) => {
    const { React, ReactDOM, antd } = window;
    const { Upload, ConfigProvider } = antd;
    const Component = profile.dragger ? Upload.Dragger : Upload;
    const h = React.createElement;
    const theme = { token: { motion: false } };

    /** Gives each authored element a marker independent of its text. */
    function part(name, text) {
      return h('em', { key: name, 'data-upload-list-part': name }, text);
    }

    /** Leaves the pending file visible while checking the action predicates. */
    function canRemove(file) {
      return file.uid !== 'pending';
    }

    /** Returns the payload for the first row and different falsy values for the others. */
    function fromFile(file) {
      if (file.uid === 'first') {
        return [file.response?.caption, [false, 0]];
      }
      if (file.uid === 'second') {
        return 0;
      }
      if (file.uid === 'third') {
        return false;
      }
      return null;
    }

    const composed = {
      showDownloadIcon: true,
      showRemoveIcon: canRemove,
      extra: [' (', [part('extra', 'note'), false, null, 0], ')'],
      previewIcon: ['(', [part('preview', 'p'), 0], ')'],
      downloadIcon: ['(', [part('download', 'd'), 0], ')'],
      removeIcon: ['(', [part('remove', 'r'), 0], ')']
    };
    const computed = {
      showDownloadIcon: true,
      showRemoveIcon: canRemove,
      extra: fromFile,
      previewIcon: fromFile,
      downloadIcon: fromFile,
      removeIcon: file => file.uid === 'first' ? part('remove', 'r') : fromFile(file)
    };

    /** Resolves the input options for the current phase of the replay. */
    function listOptions(phase) {
      if (phase === 'composed') {
        return composed;
      }
      if (phase === 'file-content' || phase === 'updated-file') {
        return computed;
      }

      const value = staticContent[phase];
      return {
        showDownloadIcon: true,
        showRemoveIcon: canRemove,
        extra: value, previewIcon: value, downloadIcon: value, removeIcon: value
      };
    }

    /** Owns the controlled file list and records vetoed and accepted actions. */
    function App() {
      const [phaseIndex, setPhaseIndex] = React.useState(0);
      const [files, setFiles] = React.useState(initialFiles);
      const [events, setEvents] = React.useState([]);
      const phase = phases[phaseIndex];

      /** Keeps callback delivery order across batched owner updates. */
      function record(event) {
        setEvents(current => [...current, event]);
      }

      /** Changes the row payload independently of its renderer options. */
      function advance() {
        setPhaseIndex(phaseIndex + 1);
        if (phases[phaseIndex + 1] === 'updated-file') {
          setFiles(updatedFiles);
        }
      }

      return h('section', { id: 'upload-list-content', 'data-phase': phase },
        h('button', { type: 'button', onClick: advance }, 'Update file-list content'),
        h(ConfigProvider, { direction: profile.direction, theme },
          h('div', { style: { width: 640 } }, h(Component, {
            fileList: files, listType: profile.id, showUploadList: listOptions(phase),
            isImageUrl: () => false,
            onPreview: profile.hasPreview ? file => record('preview:' + file.uid) : undefined,
            onDownload: file => record('download:' + file.uid),
            onRemove: file => {
              record('remove:' + file.uid);
              return phase === 'absent';
            },
            onChange: ({ file, fileList }) => {
              record('change:' + file.uid + ':' + file.status);
              setFiles(fileList);
            }
          }, h('button', { type: 'button' }, 'Upload')))),
        h('output', { id: 'upload-list-events' }, JSON.stringify(events)));
    }

    const root = ReactDOM.createRoot(document.querySelector('#mount'));
    ReactDOM.flushSync(() => root.render(h(App)));
    return antd.version;
  }, { profile, initialFiles, updatedFiles: updateContentFiles(initialFiles),
    phases: uploadListContentPhases, staticContent: uploadListStaticContent });
  assert.equal(version, antDesignReactReference.version);
}

/** Runs one profile and rejects warnings and errors from either the fixture or the library. */
async function capture(browser, scripts, profile) {
  const { locale, timeZone } = antDesignReactReference;
  const page = await browser.newPage({
    viewport: uploadListContentViewport, locale, timezoneId: timeZone
  });
  page.setDefaultTimeout(6_000);
  const diagnostics = [];
  page.on('pageerror', error => diagnostics.push(error.message));
  page.on('console', message => {
    if (['warning', 'error'].includes(message.type())) diagnostics.push(message.text());
  });
  try {
    await mount(page, scripts, profile);
    const result = await observeUploadListContent(page, profile);
    assert.deepEqual(diagnostics, [], profile.id);
    return { profile: profile.id, ...result };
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
    const profiles = [];
    for (const profile of uploadListContentProfiles) {
      profiles.push(await capture(browser, scripts, profile));
    }
    runs.push(profiles);
  }

  assert.deepEqual(runs[0], runs[1]);
  const reference = { ...antDesignReactReference, browser: browser.version(),
    viewport: uploadListContentViewport, repeat: runs.length };
  const header = JSON.stringify(reference, null, 2).replaceAll('\n', '\n  ');
  const cases = runs[0].map(sample => '    ' + JSON.stringify(sample)).join(',\n');
  writeFileSync(output, '{\n  "reference": ' + header + ',\n  "cases": [\n' + cases + '\n  ]\n}\n');
}
finally {
  await browser.close();
}
