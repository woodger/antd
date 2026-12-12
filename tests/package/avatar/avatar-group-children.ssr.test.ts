import { AvatarGroup, type AvatarGroupProps, type RenderEmptyContent } from '@woodger/antd';
import { render } from 'svelte/server';
import { expect, expectTypeOf, it } from 'vitest';
import Fixture from '../../browser/fixtures/AvatarGroupChildrenFixtures.svelte';

it('renders authored AvatarGroup entries and the count in server markup', () => {
  expectTypeOf<readonly RenderEmptyContent[]>().toExtend<AvatarGroupProps['children']>();

  const { body } = render(Fixture, { props: { id: 'group-ltr' } });

  expect(body).toMatch(/<span[^>]*data-authored-primary[^>]*ant-avatar-square[^>]*width: ?42px/);
  expect(body).toMatch(/<button[^>]*data-authored-action[^>]*>Action 0<\/button>/);
  expect(body).toContain('>+3<');
  expect(body).not.toContain('data-authored-editor');
});

it('uses explicit items in preference to the authored content', () => {
  const { body } = render(AvatarGroup, {
    props: {
      items: [{ key: 'data', label: 'Data entry', text: 'DE' }],
      children: ['Authored entry', 0]
    }
  });

  expect(body).toContain('aria-label="Data entry"');
  expect(body).toContain('>DE<');
  expect(body).not.toContain('Authored entry');
});
