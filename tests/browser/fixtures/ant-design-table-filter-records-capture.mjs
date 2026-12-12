// Captures flat Table filter passes from the verified React SSR distribution.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import {
  antDesignReactReference, antDesignReactServerRecord, createAntDesignReactServerContext
} from './ant-design-react-source.mjs';
import { createFilterRecords, visibleFilterRecords } from '../../package/table/table-filter-records.ts';

/** Isolates React caches and record identities between samples. */
function capture() {
  const { React, ReactDOMServer, antd } = createAntDesignReactServerContext();
  const { columns, dataSource, calls } = createFilterRecords();
  const table = React.createElement(antd.Table, { columns, dataSource, pagination: false });
  const markup = ReactDOMServer.renderToStaticMarkup(table);
  return { calls, rows: visibleFilterRecords(markup) };
}

const [output] = process.argv.slice(2);
assert.ok(output, 'Pass the reference output path');
const sample = capture();
assert.deepEqual(capture(), sample);
const reference = { ...antDesignReactReference, serverRecord: antDesignReactServerRecord, repeat: 2 };
const calls = sample.calls.map(call => '    ' + JSON.stringify(call)).join(',\n');
writeFileSync(output, `{
  "reference": ${JSON.stringify(reference, null, 2).replaceAll('\n', '\n  ')},
  "calls": [
${calls}
  ],
  "rows": ${JSON.stringify(sample.rows)}
}\n`);
