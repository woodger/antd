// Verifies Card tab size precedence with the published, DOM-free React renderer.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { runInContext } from 'node:vm';
import {
  antDesignReactReference, antDesignReactServerRecord, createAntDesignReactServerContext
} from './ant-design-react-source.mjs';
import { cardTabSizeCases, cardTabSizeItems, readCardTabSize } from './card-tab-size-cases.ts';

/** Renders each profile in a fresh React context and reads its Tabs modifier. */
function capture() {
  const context = createAntDesignReactServerContext();
  Object.assign(context, { cardTabSizeCases, cardTabSizeItems });
  const html = runInContext(`cardTabSizeCases.map(({ componentSize, props }) => {
    const card = React.createElement(antd.Card, { ...props, tabList: cardTabSizeItems });
    const provider = React.createElement(antd.ConfigProvider, { componentSize }, card);
    return ReactDOMServer.renderToString(provider);
  })`, context);

  return Object.fromEntries(cardTabSizeCases.map(({ id }, index) => [
    id, readCardTabSize(html[index])
  ]));
}

const output = process.argv[2];
assert.ok(output, 'Pass the output path');
const cases = capture();
assert.deepEqual(capture(), cases);
const { version, revision, archives } = antDesignReactReference;
const reference = { version, revision, archives, server: antDesignReactServerRecord, repeat: 2 };
writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
