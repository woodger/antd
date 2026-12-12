// Measure shared semantic callback arguments using the unmodified Ant Design server bundle.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import {
  antDesignReactReference, antDesignReactServerRecord, createAntDesignReactServerContext
} from './ant-design-react-source.mjs';
import { createOverlaySemanticProbe } from './overlay-semantic-probe.ts';

/** Keep the provider and its callbacks stable while the second render adds local slots. */
function capture() {
  const { React, ReactDOMServer, antd } = createAntDesignReactServerContext();
  const h = React.createElement;
  const cases = [];
  for (const name of ['Tooltip', 'Popover', 'Popconfirm', 'Dropdown']) {
    const { calls, provider, local } = createOverlaySemanticProbe();
    const config = { [name.toLowerCase()]: provider };
    const props = name === 'Dropdown'
      ? { menu: { items: [{ key: 'one', label: 'One' }] } }
      : { title: 'Title' };

    for (const overrides of [{}, { ...local, arrow: false }]) {
      const trigger = h('button', null, 'Open');
      const overlay = h(antd[name], { ...props, ...overrides, open: false }, trigger);
      ReactDOMServer.renderToStaticMarkup(h(antd.ConfigProvider, config, overlay));
    }
    cases.push({ name, calls });
  }

  return cases;
}

const cases = capture();
assert.deepEqual(capture(), cases);
const reference = { ...antDesignReactReference, serverRecord: antDesignReactServerRecord, repeat: 2 };
const output = new URL('../../reference/ant-design-overlay-semantic.json', import.meta.url);
writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
