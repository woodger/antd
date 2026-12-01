import { AutoComplete, type AutoCompleteOption } from '@woodger/antd';
import { render } from 'svelte/server';
import { expect, it } from 'vitest';
import registry from '../../porting-registry';
import observation from '../../reference/ant-design-auto-complete-press-events-observation.json';

it('records press and click against the pinned React bundle', () => {
  expect(observation.reference).toMatchObject({
    version: registry.upstream.version, revision: registry.upstream.revision
  });
  for (const capture of [...observation.react, ...observation.svelte, observation.unmountReact]) {
    expect(capture.diagnostics).toEqual([]);
  }
});

it('keeps AutoComplete press props at the component boundary during SSR', () => {
  /** Native press callbacks need an actual DOM event. */
  function callback() {
    throw new Error('SSR called an AutoComplete press handler');
  }

  const { body } = render(AutoComplete<AutoCompleteOption>, {
    props: {
      options: [{ label: 'Alpha', value: 'a' }],
      defaultOpen: true,
      onMouseDown: callback,
      onClick: callback,
      classNames: ({ props }) => ({
        root: props.onMouseDown === callback && props.onClick === callback
          ? 'press-handlers-present' : undefined
      })
    }
  });

  expect(body).toContain('press-handlers-present');
  expect(body).toMatch(/<input\b[^>]*role="combobox"[^>]*aria-expanded="false"/);
  expect(body).not.toMatch(/\son(?:mouse|pointer)down\s*=|\sonclick\s*=/i);
});
