import type { ComponentProps } from 'svelte';
import { render } from 'svelte/server';
import { expect, expectTypeOf, it, vi } from 'vitest';
import {
  Popconfirm,
  Popover,
  type AvatarGroupMax,
  type PopoverContent,
  type RenderEmptyContent
} from '@woodger/antd';
import registry from '../../porting-registry';
import reference from '../../browser/fixtures/ant-design-overlay-content-reference.json';
import OverlayContentCase from '../../browser/fixtures/OverlayContentCase.svelte';
import type { OverlayContentProfile } from '../../browser/fixtures/overlay-content.types';

it('exports nested content from the package and keeps the required confirmation title', () => {
  expect(reference.reference).toMatchObject({
    version: registry.upstream.version,
    revision: registry.upstream.revision,
    archiveSha256: registry.upstream.archiveSha256,
    source: 'package/dist/antd.min.js'
  });
  expectTypeOf<readonly RenderEmptyContent[]>().toExtend<PopoverContent>();
  expectTypeOf<ComponentProps<typeof Popover>['title']>()
    .toEqualTypeOf<PopoverContent | { render: () => RenderEmptyContent } | null | undefined>();
  type ConfirmationContent = Exclude<PopoverContent, boolean> | { render: () => RenderEmptyContent; };
  expectTypeOf<ComponentProps<typeof Popconfirm>['title']>().toEqualTypeOf<ConfirmationContent>();
  expectTypeOf<ComponentProps<typeof Popconfirm>['description']>()
    .toEqualTypeOf<ConfirmationContent | null | undefined>();
  expectTypeOf<NonNullable<AvatarGroupMax['popover']>['content']>()
    .toEqualTypeOf<ComponentProps<typeof Popover>['content']>();
});

for (const family of ['popover', 'popconfirm', 'avatar-group'] as const) {
  const sample: OverlayContentProfile = { name: family, family, variant: 'mixed' };

  it(`renders the ${family} array in its hidden server shell`, () => {
    const onSnippet = vi.fn();
    const { body } = render(OverlayContentCase, { props: { sample, onSnippet } });
    const markup = body.replace(/<!--[\s\S]*?-->/g, '');

    expect(markup).toMatch(/role="dialog"[^>]*\shidden(?:[\s=>])/);
    if (sample.family === 'avatar-group') {
      expect(onSnippet).not.toHaveBeenCalled();
      expect(markup).toContain('Review 0 []');
      expect(markup).toContain('Summary step 2 ');
      expect(markup).not.toContain('data-content-mark=');
    }
    else {
      expect(onSnippet).toHaveBeenCalledTimes(1);
      expect(markup).toContain('Review 0 [<strong data-content-mark="heading">Nested</strong>]');
      expect(markup).toContain('Summary step 2 <em data-content-mark="details">finish</em>');
    }
  });

  it(`defers nested Snippets when ${family} has destroyOnHidden`, () => {
    const onSnippet = vi.fn();
    const { body } = render(OverlayContentCase, {
      props: { sample, onSnippet, destroyOnHidden: true }
    });

    expect(onSnippet).not.toHaveBeenCalled();
    expect(body).toMatch(/role="dialog"[^>]*\shidden(?:[\s=>])/);
    expect(body).not.toContain('data-content-mark=');
  });
}
