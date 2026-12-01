import { AutoComplete, type AutoCompleteOption } from '@woodger/antd';
import { render } from 'svelte/server';
import { expect, it } from 'vitest';
import registry from '../../porting-registry';
import observation from '../../reference/ant-design-auto-complete-press-events-observation.json';
import ownerObservation from '../../reference/ant-design-auto-complete-selection-owner-observation.json';

it('pins the press and selection callback observations to React', () => {
  const upstream = {
    version: registry.upstream.version, revision: registry.upstream.revision
  };

  expect(observation.reference).toMatchObject(upstream);
  expect(ownerObservation.reference).toMatchObject(upstream);
  const captures = [
    ...observation.react, ...observation.svelte, observation.unmountReact,
    ...ownerObservation.react, ...ownerObservation.svelte
  ];
  for (const capture of captures) {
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
