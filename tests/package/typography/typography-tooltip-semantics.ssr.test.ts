import { render } from 'svelte/server';
import { expect, it, vi } from 'vitest';
import TypographyTooltipSemanticFixture from '../../browser/fixtures/TypographyTooltipSemanticFixture.svelte';
import reference from '../../reference/ant-design-typography-tooltip-semantics.json';
import registry from '../../porting-registry';

it('prepares ellipsis tooltip semantics during SSR with the popup still absent', () => {
  expect(reference.reference.revision).toBe(registry.upstream.revision);
  expect(reference.reference.archives.at(-1)?.sha256).toBe(registry.upstream.archiveSha256);

  vi.useFakeTimers();
  try {
    const onSemantic = vi.fn();
    const { body } = render(TypographyTooltipSemanticFixture, { props: { onSemantic } });

    expect(onSemantic.mock.calls).toEqual(reference.server.ellipsis.calls);
    expect(body).toContain('id="semantic-trigger"');
    expect(body.includes('role="tooltip"')).toBe(reference.server.ellipsis.hasPopup);
    expect(vi.getTimerCount()).toBe(0);
  }
  finally {
    vi.useRealTimers();
  }
});

it('supplies inherited semantics for the rendered edit and copy buttons', () => {
  const onSemantic = vi.fn();
  const { body } = render(TypographyTooltipSemanticFixture, { props: { onSemantic, withActions: true } });

  expect(onSemantic.mock.calls).toEqual(reference.server.actions.calls);
  expect(body).toContain('aria-label="Edit entry"');
  expect(body).toContain('aria-label="Copy entry"');
  expect(body.includes('role="tooltip"')).toBe(reference.server.actions.hasPopup);
});
