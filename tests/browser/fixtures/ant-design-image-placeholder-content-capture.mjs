// Captures loading placeholders from the verified Ant Design React server build.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { runInContext } from 'node:vm';
import {
  antDesignReactReference, antDesignReactServerRecord, createAntDesignReactServerContext
} from './ant-design-react-source.mjs';

/** Records authored nodes, native image presence, and built-in progress markup. */
function capture() {
  const context = createAntDesignReactServerContext();
  const result = runInContext(String.raw`(() => {
    const h = React.createElement;
    const label = h('strong', { key: 'label', 'data-loading-label': 'yes' }, 'photo');
    const array = ['Loading ', [label, false, null, 0]];
    const fragment = h(React.Fragment, null, ...array);
    const samples = {
      default: undefined, true: true, false: false, null: null, empty: '', zero: 0,
      number: 25, text: 'Waiting', fragment, array, progressOff: { progress: false },
      progress: { progress: true }, noSource: fragment, noSourceText: 'Waiting'
    };

    /** Measures a cold server render before an image can load. */
    function measure(name, placeholder) {
      const src = name.startsWith('noSource') ? undefined : 'sample.png';
      const body = ReactDOMServer.renderToString(h(antd.Image, { src, alt: 'Photo', placeholder }));
      const pattern = /<div[^>]*class="ant-image-(?:placeholder|progress-content)"[^>]*>(.*?)<\/div>/;
      const match = body.match(pattern);
      return {
        image: body.includes('<img'),
        background: body.includes('ant-image-img-placeholder'),
        progress: body.includes('ant-image-progress-wrapper'),
        content: match?.[1] ?? null
      };
    }

    return JSON.stringify(Object.fromEntries(Object.entries(samples).map(([name, value]) => (
      [name, measure(name, value)]
    ))));
  })()`, context);
  return JSON.parse(result);
}

const path = process.argv[2];
assert.ok(path, 'Pass the reference output path');
const { version, revision, archives } = antDesignReactReference;
const results = capture();
assert.deepEqual(capture(), results);
const reference = {
  version,
  revision,
  archiveSha256: archives[2].sha256,
  server: antDesignReactServerRecord,
  repeat: 2
};
writeFileSync(path, JSON.stringify({ reference, results }, null, 2) + '\n');
