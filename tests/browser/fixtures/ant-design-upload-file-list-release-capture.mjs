// Captures the released Upload list and the requests that outlive its rows.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import { actOnUploadRelease, readUploadRelease } from '../upload/upload-file-list-release-driver.ts';

const { version, locale, timeZone } = antDesignReactReference;
const viewport = { width: 900, height: 680 };
const scenarios = [
  {
    id: 'controlled-upload',
    controlled: true,
    actions: [
      'pick:pending.txt', 'progress:pending.txt', 'release', 'progress:pending.txt',
      'success:pending.txt', 'abort', 'pick:next.txt', 'success:next.txt'
    ]
  },
  {
    id: 'dragger-after-takeover',
    drag: true,
    actions: [
      'pick:pending.txt', 'control', 'release', 'progress:pending.txt',
      'abort', 'abort', 'drop:next.txt', 'success:next.txt'
    ]
  },
  {
    id: 'release-in-change',
    controlled: true,
    releaseInChange: true,
    actions: ['pick:pending.txt', 'success:pending.txt', 'pick:next.txt', 'success:next.txt']
  }
];

/** Mounts the verified React bundle with deferred, locally driven requests. */
async function mount(page, scripts, scenario) {
  await page.setContent('<main id="root"></main>');
  for (const content of scripts) {
    await page.addScriptTag({ content });
  }

  const actual = await page.evaluate(scenario => {
    const { React, ReactDOM, antd } = window;
    const h = React.createElement;
    const Widget = scenario.drag ? antd.Upload.Dragger : antd.Upload;
    const defaultFileList = [{ uid: 'default', name: 'default.txt', status: 'done' }];
    const ownerList = [{ uid: 'owner', name: 'owner.txt', status: 'done' }];
    const requests = new Map();
    const theme = { token: { motion: false } };

    /** Captures the public identity, status, and progress of a file. */
    function fileRecord(file) {
      return [file.name, file.status ?? null, file.percent ?? null];
    }

    /** Presents one file picker and exposes independent owner and transport commands. */
    function Owner() {
      const [files, setFiles] = React.useState(scenario.controlled ? ownerList : undefined);
      const [current, setCurrent] = React.useState([]);
      const [events, setEvents] = React.useState([]);
      const upload = React.useRef(null);

      /** Appends native Upload change and transport events in their delivered order. */
      function record(event) {
        setEvents(previous => [...previous, event]);
      }

      /** Applies an owner update or calls the same request callbacks as a transport. */
      function command(event) {
        const [action, name] = event.currentTarget.value.split(':', 2);
        switch (action) {
          case 'control':
            setFiles(ownerList);
            break;
          case 'release':
            setFiles(undefined);
            break;
          case 'abort':
            upload.current.upload.abort();
            break;
          case 'progress':
            requests.get(name).onProgress({ percent: 35 });
            break;
          case 'success':
            requests.get(name).onSuccess({ ok: true });
            break;
          default: throw new Error('Unknown upload release command ' + action);
        }
      }

      return h(antd.ConfigProvider, { theme },
        h('div', { id: 'upload-release-host' },
          h(Widget, {
            ref: upload,
            defaultFileList,
            ...(files === undefined ? {} : { fileList: files }),
            onChange(info) {
              record(['change', fileRecord(info.file), info.fileList.map(fileRecord)]);
              if (scenario.releaseInChange && info.file.name === 'pending.txt') {
                setFiles(undefined);
              }
              else if (files !== undefined) {
                setFiles(info.fileList);
              }
            },
            customRequest(options) {
              const name = options.file.name;
              requests.set(name, options);
              record(['request', name]);
              return { abort: () => record(['abort', name]) };
            }
          }, h('span', null, 'Choose files'))),
        h('input', { id: 'upload-release-editor', 'aria-label': 'Upload editor' }),
        h('button', { id: 'upload-release-command', type: 'button', onClick: command }, 'Command'),
        h('button', {
          id: 'upload-release-inspect',
          type: 'button',
          onClick: () => setCurrent(upload.current.fileList.map(fileRecord))
        }, 'Inspect'),
        h('output', { id: 'upload-release-files', hidden: true }, JSON.stringify(current)),
        h('output', { id: 'upload-release-events', hidden: true }, JSON.stringify(events)));
    }

    const root = ReactDOM.createRoot(document.getElementById('root'));
    ReactDOM.flushSync(() => root.render(h(Owner)));
    return antd.version;
  }, scenario);
  assert.equal(actual, version);
}

/** Runs the same browser actions in separate mounts and records settled public state. */
async function capture(browser, scripts) {
  const profiles = [];
  for (const scenario of scenarios) {
    const page = await browser.newPage({ locale, timezoneId: timeZone, viewport });
    page.setDefaultTimeout(8_000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) {
        errors.push(message.text());
      }
    });

    try {
      await mount(page, scripts, scenario);
      await page.locator('#upload-release-editor').focus();
      const frames = [];
      for (const action of ['mount', ...scenario.actions]) {
        await actOnUploadRelease(page, action);
        await page.evaluate(() => new Promise(resolve => {
          requestAnimationFrame(() => requestAnimationFrame(resolve));
        }));
        frames.push({ action, ...await readUploadRelease(page) });
      }
      assert.deepEqual(errors, [], scenario.id);
      profiles.push({ scenario, frames });
    }
    finally {
      await page.close();
    }
  }
  return profiles;
}

/** Writes one complete observation per line so event arrays stay readable. */
function serialize(reference, profiles) {
  const entries = profiles.map(({ scenario, frames }) => [
    '    {',
    '      "scenario": ' + JSON.stringify(scenario) + ',',
    '      "frames": [',
    frames.map(frame => '        ' + JSON.stringify(frame)).join(',\n'),
    '      ]',
    '    }'
  ].join('\n'));
  const metadata = JSON.stringify(reference, null, 2).replaceAll('\n', '\n  ');
  return '{\n  "reference": ' + metadata + ',\n  "profiles": [\n' + entries.join(',\n') + '\n  ]\n}\n';
}

const output = process.argv[2];
assert.ok(output, 'Pass the reference output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });

try {
  const profiles = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), profiles);
  const reference = {
    ...antDesignReactReference, rcUpload: '1.1.1', viewport, browser: browser.version(), repeat: 2
  };
  writeFileSync(output, serialize(reference, profiles));
}
finally {
  await browser.close();
}
