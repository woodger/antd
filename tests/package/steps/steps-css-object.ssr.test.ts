import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import StepsCssObjectFixtures from '../../browser/fixtures/StepsCssObjectFixtures.svelte';

describe('packaged Steps CSS objects', () => {
  it('serializes root, item, and rendered icon CSS objects in their authored order', () => {
    const { body } = render(StepsCssObjectFixtures);

    expect(body).toContain('margin-block-start:12px;--steps-root:local-direct;--steps-keep:root');
    expect(body).toContain('padding-block-start:10px;--steps-item:item-direct;--steps-keep:item');
    expect(body).toContain('color:rgb(33, 34, 35);border-top-width:6px;opacity:0.78');
    expect(body).not.toContain('[object Object]');
  });

  it('clears root and step-specific declarations and retains explicit zeros', () => {
    const { body } = render(StepsCssObjectFixtures, { props: { initialPhase: 1 } });

    expect(body).toContain('margin-block-start:0');
    expect(body).toContain('border-top-width:0');
    expect(body).not.toContain('--steps-root:');
    expect(body).not.toContain('--steps-item:item-direct');
    expect(body).not.toContain('[object Object]');
  });
});
