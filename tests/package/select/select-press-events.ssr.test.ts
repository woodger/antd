import { Select, type SelectOption } from '@woodger/antd';
import { render } from 'svelte/server';
import { expect, it } from 'vitest';
import registry from '../../porting-registry';
import observation from '../../reference/ant-design-select-press-events-observation.json';
import surfaces from '../../reference/ant-design-select-press-surfaces-reference.json';
import ownerObservation from '../../reference/ant-design-select-selection-owner-observation.json';
import closeObservation from '../../reference/ant-design-select-unmount-close-observation.json';

it('records press sequences against the pinned React bundle', () => {
  const upstream = { version: registry.upstream.version, revision: registry.upstream.revision };

  expect(observation.reference).toMatchObject(upstream);
  expect(surfaces.reference).toMatchObject(upstream);
  expect(ownerObservation.reference).toMatchObject(upstream);
  expect(closeObservation.reference).toMatchObject({
    ...upstream, bundleSha256: ownerObservation.reference.bundleSha256
  });
  const captures = [...observation.react, ...observation.svelte, ...surfaces.react,
    ...ownerObservation.react];
  for (const capture of captures) {
    expect(capture.diagnostics).toEqual([]);
  }
});

it('provides the press callbacks to semantic props during SSR', () => {
  /** Native press callbacks can only run when a DOM event is delivered. */
  function callback() {
    throw new Error('SSR called a Select press handler');
  }

  const { body } = render(Select<string, undefined, SelectOption<string>>, {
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
