// Captures actual maxTagPlaceholder calls and output from the pinned React server bundle.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { runInContext } from 'node:vm';
import { antDesignReactReference, createAntDesignReactServerContext } from './ant-design-react-source.mjs';
import {
  tagPlaceholderContent, tagPlaceholderFamilies, tagPlaceholderMarkup, tagPlaceholderOptions,
  tagPlaceholderParent, tagPlaceholderProfiles, tagPlaceholderRecords
} from './tag-placeholder-cases.ts';

/** Runs the public components without a DOM or local Svelte code. */
function capture() {
  const context = createAntDesignReactServerContext();
  return runInContext(`(() => {
    const h = React.createElement;
    const tagPlaceholderContent = ${tagPlaceholderContent.toString()};
    const tagPlaceholderRecords = ${tagPlaceholderRecords.toString()};
    const tagPlaceholderMarkup = ${tagPlaceholderMarkup.toString()};
    const families = ${JSON.stringify(tagPlaceholderFamilies)};
    const profiles = ${JSON.stringify(tagPlaceholderProfiles)};
    const options = ${JSON.stringify(tagPlaceholderOptions)};
    const parent = ${tagPlaceholderParent};
    const rich = h('em', { key: 'rich', 'data-placeholder-label': '' }, 'Rich beta');
    const marker = h('b', { key: 'marker', 'data-placeholder-marker': '' }, 'Hidden');

    /** Runs one mode through the public renderer and captures order and untruncated records. */
    function scenario(family, profile) {
      const trace = [];
      const single = profile.id === 'single';
      const values = profile.id === 'no-selection' ? [] : options.map(item => item.value);
      const paths = values.map(value => [parent, value]);
      const treeData = options.map(({ value, label, disabled }) => ({ value, title: label, disabled }));
      let props;
      switch (family) {
        case 'Select':
          props = { mode: single ? undefined : 'multiple', options, defaultValue: single ? values[0] : values };
          if (profile.output === 'labels') props.labelRender = item => item.value === 'b' ? rich : item.label;
          break;
        case 'Cascader':
          props = { multiple: !single, options: [{ value: parent, label: 'Group', children: options }],
            defaultValue: single ? paths[0] : paths, showCheckedStrategy: antd.Cascader.SHOW_CHILD };
          if (profile.output === 'labels') {
            props.displayRender = labels => labels[1] === 'Full beta' ? ['Path ', rich, 0] : labels[1];
          }
          break;
        case 'TreeSelect':
          props = { multiple: !single, treeData, defaultValue: single ? values[0] : values };
          if (profile.output === 'labels') {
            props.treeTitleRender = node => node.value === 'b' ? rich : h('span', { key: node.value }, node.title);
          }
          break;
      }

      /** Records the values before returning authored summary content. */
      function placeholder(omitted) {
        trace.push(['placeholder', tagPlaceholderRecords(omitted)]);
        switch (profile.output) {
          case 'labels': return [marker, omitted.map(item => item.label)];
          case 'markup': return [marker, [' ', 0]];
          case 'zero': return 0;
          case 'title': return 'Computed title';
          case 'false': return false;
          case 'null': return null;
          case 'undefined': return undefined;
        }
      }

      /** Returns the summary label verbatim to observe how the two hooks compose. */
      function tagRender(info) {
        trace.push(info.isMaxTag ? ['summary', tagPlaceholderContent(info.label)] : ['item', info.value]);
        return info.isMaxTag ? info.label : null;
      }

      const body = ReactDOMServer.renderToString(h(antd[family], {
        ...props, maxTagCount: profile.count ?? undefined, maxTagTextLength: 2,
        maxTagPlaceholder: placeholder, tagRender: profile.customTag ? tagRender : undefined
      }));
      return { family, id: profile.id, trace, markup: tagPlaceholderMarkup(body, !profile.customTag) };
    }

    return families.flatMap(family => profiles.map(profile => scenario(family, profile)));
  })()`, context);
}

const output = process.argv[2];
assert.ok(output, 'Pass an output path');
const cases = capture();
assert.equal(JSON.stringify(cases), JSON.stringify(capture()));
const reference = { ...antDesignReactReference, repeat: 2 };
const header = JSON.stringify(reference, null, 2).replaceAll('\n', '\n  ');
const rows = cases.map(entry => '    ' + JSON.stringify(entry)).join(',\n');
writeFileSync(output, '{\n  "reference": ' + header + ',\n  "cases": [\n' + rows + '\n  ]\n}\n');
