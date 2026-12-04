// Records the effective Upload flag and file control from the official React server renderer.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { hash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';
import keyboard from '../../reference/ant-design-picker-keyboard-reference.json'
  with { type: 'json' };
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';

const outputPath = process.argv[2];
assert.ok(outputPath, 'Pass the reference output path');
const { version, revision, archives } = antDesignReactReference;
const server = keyboard.reference.serverRecord;
const [react, reactDOM, dayjs, antd] = loadAntDesignReactScripts();
assert.equal(server.sha256, archives.find(archive => archive.name === server.name)?.sha256);
const serverArchive = `.upstream/artifacts/${server.name}`;
const serverScript = execFileSync('tar', ['-xOzf', serverArchive, server.member]);
assert.equal(hash('sha256', serverScript), server.scriptSha256);

/** Renders both public components in a fresh context without window or document. */
function capture() {
  const context = createContext({ TextEncoder, TextDecoder, console });
  runInContext('globalThis.self = globalThis;', context);
  for (const script of [react, reactDOM, serverScript.toString(), dayjs, antd]) {
    runInContext(script, context);
  }
  assert.equal(runInContext('antd.version', context), version);
  const snapshot = runInContext(String.raw`(() => {
    const { ConfigProvider, Upload } = antd;
    const h = React.createElement;
    const results = {};
    for (const setting of ['omitted', 'undefined', 'false', 'true']) {
      const props = setting === 'omitted' ? {} : {
        supportServerRender: setting === 'undefined' ? undefined : setting === 'true'
      };
      results[setting] = [Upload, Upload.Dragger].map(Widget => {
        const upload = {
          classNames: ({ props }) => ({
            root: 'upload-provider-server-' + props.supportServerRender
          }),
          styles: ({ props }) => ({
            root: { '--upload-provider-server': String(props.supportServerRender) }
          })
        };
        const html = ReactDOMServer.renderToString(h(ConfigProvider, { upload }, h(Widget, {
          ...props,
          classNames: ({ props }) => ({ root: 'upload-local-server-' + props.supportServerRender }),
          styles: ({ props }) => ({
            trigger: { '--upload-local-server': String(props.supportServerRender) }
          })
        }, h('button', { type: 'button', 'data-upload-server-trigger': 'yes' }, 'Choose a file'))));
        return {
          providerClass: html.match(/upload-provider-server-(\w+)/)?.[0] ?? null,
          localClass: html.match(/upload-local-server-(\w+)/)?.[0] ?? null,
          providerStyle: html.match(/--upload-provider-server:(\w+)/)?.[0] ?? null,
          localStyle: html.match(/--upload-local-server:(\w+)/)?.[0] ?? null,
          fileInputs: [...html.matchAll(/<input\b[^>]*\btype="file"/g)].length,
          authoredTriggers: [...html.matchAll(/data-upload-server-trigger="yes"/g)].length,
          nativeAttribute: /\bsupportserverrender\s*=/i.test(html)
        };
      });
    }
    return JSON.stringify(results);
  })()`, context);

  const results = {};
  for (const [setting, [upload, dragger]] of Object.entries(JSON.parse(snapshot))) {
    assert.deepEqual(upload, dragger, setting);
    results[setting] = upload;
  }
  return results;
}

const results = capture();
assert.deepEqual(capture(), results);
const reference = { version, revision, archiveSha256: archives[2].sha256, server, repeat: 2 };
writeFileSync(outputPath, JSON.stringify({ reference, results }, null, 2) + '\n');
