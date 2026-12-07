import type { PopoverProps, RenderEmptyContent, TooltipProps } from '@woodger/antd';
import { render } from 'svelte/server';
import { expect, expectTypeOf, it, vi } from 'vitest';
import OverlayProducerFixture from '../../browser/fixtures/OverlayProducerFixture.svelte';
import { overlayProducerProfiles } from '../../browser/popup/overlay-producer-driver';
import reference from '../../reference/ant-design-overlay-producer-reference.json';
import registry from '../../porting-registry';

it('evaluates the same authored slots as React before mounting closed overlays', () => {
  type Producer = { render: () => RenderEmptyContent; };
  expectTypeOf<Producer>().toExtend<TooltipProps['title']>();
  expectTypeOf<Producer>().toExtend<TooltipProps['overlay']>();
  expectTypeOf<Producer>().toExtend<PopoverProps['content']>();
  expect(reference.reference.revision).toBe(registry.upstream.revision);
  expect(reference.reference.archives.at(-1)?.sha256).toBe(registry.upstream.archiveSha256);

  const calls: string[] = [];
  const { body: tooltip } = render(OverlayProducerFixture, { props: { profile: overlayProducerProfiles[0],
    onProduce: (_phase, slot) => calls.push(`tooltip.${slot}`) } });
  const { body: zero } = render(OverlayProducerFixture, { props: { profile: 'tooltip-zero',
    onProduce: (_phase, slot) => calls.push(`tooltip.unused${slot}`) } });
  const { body: popover } = render(OverlayProducerFixture, { props: { profile: overlayProducerProfiles[2],
    onProduce: (_phase, slot) => calls.push(`popover.${slot}`) } });

  expect(calls).toEqual(reference.server.calls);
  expect(tooltip).toContain('data-produced="heading"');
  expect(zero).toMatch(/>0<!--/);
  expect(popover).toContain('data-produced="detail"');
  expect(popover).toMatch(/role="dialog"[^>]*\shidden(?:[\s=>])/);
});

it('prepares closed ellipsis and overflow content while AvatarGroup defers the returned Snippet', () => {
  const onProduce = vi.fn();
  const onSnippet = vi.fn();

  const { body: typography } = render(OverlayProducerFixture, {
    props: { profile: 'typography', onProduce }
  });
  const { body: avatar } = render(OverlayProducerFixture, {
    props: { profile: 'avatar', onProduce, onSnippet }
  });

  expect(onProduce.mock.calls).toEqual([[0, 'title'], [0, 'content']]);
  expect(typography).not.toContain('data-produced="heading"');
  expect(avatar).not.toContain('data-produced="avatar"');
  expect(onSnippet).not.toHaveBeenCalled();
});
