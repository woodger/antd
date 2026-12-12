// Captures default and authored Sider trigger content from the pinned React server bundle.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { runInContext } from 'node:vm';
import {
  antDesignReactReference, antDesignReactServerRecord, createAntDesignReactServerContext
} from './ant-design-react-source.mjs';

/** Renders the ordinary and zero-width triggers in a fresh server context. */
function capture() {
  const context = createAntDesignReactServerContext();
  const result = runInContext(String.raw`(() => {
    const h = React.createElement;
    const label = h('strong', { key: 'details', 'data-label': 'yes' }, 'details');
    const variants = {
      omitted: undefined, hidden: null, zero: 0, empty: '', false: false, true: true,
      emptyList: [], text: 'Custom label', nested: ['More ', [label, false, null, 0]]
    };

    /** Keeps the trigger's original markup and records its SVG separately. */
    function renderTrigger(collapsedWidth, name, trigger) {
      const props = { collapsible: true, collapsedWidth };
      if (name !== 'omitted') {
        props.trigger = trigger;
      }
      const sider = h(antd.Layout.Sider, props, 'Sidebar');
      const html = ReactDOMServer.renderToString(sider);
      const triggerPattern =
        /<[^>]*class="ant-layout-sider-(?:zero-width-)?trigger[^>]*>(.*)<\/[^>]+><\/aside>$/;
      const match = html.match(triggerPattern);
      if (!match) {
        return null;
      }

      const content = match[1];
      const icon = content.match(/data-icon="([^"]+)"/)?.[1] ?? null;
      return { icon, content: icon === null ? content : null };
    }

    const results = {};
    for (const width of [80, 0]) {
      results[width] = {};
      for (const [name, trigger] of Object.entries(variants)) {
        results[width][name] = renderTrigger(width, name, trigger);
      }
    }
    return JSON.stringify(results);
  })()`, context);
  return JSON.parse(result);
}

const output = process.argv[2];
assert.ok(output, 'Pass the reference output path');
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
writeFileSync(output, JSON.stringify({ reference, results }, null, 2) + '\n');
