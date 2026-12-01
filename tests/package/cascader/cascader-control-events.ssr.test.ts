import { Cascader, type CascaderOption } from '@woodger/antd';
import { render } from 'svelte/server';
import { expect, it } from 'vitest';
import registry from '../../porting-registry';
import observation from '../../reference/ant-design-cascader-control-events-observation.json';

it('records selector interactions against the pinned React bundle', () => {
  expect(observation.reference).toMatchObject({
    version: registry.upstream.version,
    revision: registry.upstream.revision
  });
  for (const capture of [...observation.react, ...observation.svelte]) {
    expect(capture.diagnostics).toEqual([]);
  }
});

it('exposes selector callbacks to semantic styles without emitting handler attributes', () => {
  /** An owner callback may only be called by a browser interaction. */
  function callback() {
    throw new Error('The server called a Cascader event handler');
  }

  const { body } = render(Cascader<CascaderOption, false>, {
    props: {
      options: [{ label: 'Choice', value: 'choice' }],
      defaultOpen: true,
      onKeyDown: callback,
      onKeyUp: callback,
      onMouseDown: callback,
      onClick: callback,
      classNames: ({ props }) => ({
        root: [props.onKeyDown, props.onKeyUp, props.onMouseDown, props.onClick]
          .every(listener => listener === callback) ? 'control-events-present' : undefined
      })
    }
  });

  expect(body).toContain('control-events-present');
  expect(body).toMatch(/<input\b[^>]*role="combobox"[^>]*aria-expanded="true"/);
  expect(body).toContain('popover="manual" hidden');
  expect(body).not.toMatch(/\son(?:key(?:down|up)|mousedown|click)\s*=/i);
});
