import { createRawSnippet, type ComponentProps } from 'svelte';
import { describe, expect, expectTypeOf, it, vi } from 'vitest';
import { render } from 'svelte/server';
import {
  Popconfirm,
  Popover,
  Tooltip,
  type FormTooltipProps,
  type SliderTooltipConfig,
  type TooltipProps,
  type TooltipSemanticProps
} from '@woodger/antd';
import registry from '../../porting-registry';
import reference from '../../browser/fixtures/ant-design-overlay-container-reference.json';
import tooltipReference from '../../browser/fixtures/ant-design-tooltip-container-reference.json';
import OverlayContainerCase from '../../browser/fixtures/OverlayContainerCase.svelte';
import type { OverlayContainerCase as ContainerCase } from '../../browser/fixtures/overlay-container-presets';

describe('Overlay container source inheritance SSR', () => {
  it('pins container priorities to the official source archive', () => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version,
      revision: registry.upstream.revision,
      archiveSha256: registry.upstream.archiveSha256,
      source: 'package/dist/antd.min.js'
    });
  });

  for (const sample of reference.cases) {
    it(`keeps the native SSR shell without calling DOM getters for ${sample.name}`, () => {
      const { body } = render(OverlayContainerCase, { props: {
        sample: sample as ContainerCase,
        onCall: () => { throw new Error('Unexpected SSR container call'); }
      } });

      expect(body).toContain('id="overlay-parent"');
      expect(body).toContain('id="overlay-shadow"');
      expect(body).toContain('aria-label="Overlay container calls">[]');
      expect(body.toLowerCase()).not.toMatch(/get(?:popup|tooltip)container=/);
    });
  }

  for (const sample of reference.cases.filter(item =>
    item.name.endsWith('-parent') || item.name === 'tooltip-svg')) {
    it(`defers getters with an explicitly open ${sample.name} during SSR`, () => {
      const { body } = render(OverlayContainerCase, { props: {
        sample: sample as ContainerCase,
        opened: true,
        onCall: () => { throw new Error('Unexpected open SSR container call'); }
      } });

      expect(body).toContain('aria-label="Overlay container calls">[]');
      if (sample.component !== 'typography') {
        const surfaces = Array.from(body.matchAll(/<(?:span|div)[^>]*\spopover="manual"[^>]*>/g));
        expect(surfaces).toHaveLength(sample.component === 'slider-range' ? 2 : 1);
        for (const [surface] of surfaces) expect(surface).toMatch(/\shidden(?:[=\s>])/);
      }
    });
  }
});

describe('getTooltipContainer package and SSR contract', () => {
  it('matches the pinned public getter type across overlay entry points', () => {
    expect(tooltipReference.reference).toMatchObject({
      version: registry.upstream.version,
      revision: registry.upstream.revision,
      archiveSha256: registry.upstream.archiveSha256,
      source: 'package/dist/antd.min.js'
    });
    expectTypeOf<TooltipProps['getTooltipContainer']>()
      .toEqualTypeOf<((trigger: HTMLElement) => HTMLElement) | undefined>();
    expectTypeOf<ComponentProps<typeof Tooltip>['getTooltipContainer']>()
      .toEqualTypeOf<TooltipProps['getTooltipContainer']>();
    expectTypeOf<ComponentProps<typeof Popover>['getTooltipContainer']>()
      .toEqualTypeOf<TooltipProps['getTooltipContainer']>();
    expectTypeOf<ComponentProps<typeof Popconfirm>['getTooltipContainer']>()
      .toEqualTypeOf<TooltipProps['getTooltipContainer']>();
    expectTypeOf<SliderTooltipConfig['getTooltipContainer']>()
      .toEqualTypeOf<TooltipProps['getTooltipContainer']>();
    expectTypeOf<FormTooltipProps['getTooltipContainer']>()
      .toEqualTypeOf<TooltipProps['getTooltipContainer']>();
  });

  for (const sample of tooltipReference.cases) {
    it(`defers both DOM getters while ${sample.name} renders open on the server`, () => {
      const { body } = render(OverlayContainerCase, { props: {
        sample: sample as ContainerCase,
        opened: true,
        onCall: () => { throw new Error('Unexpected SSR container call'); }
      } });

      expect(body).toContain('id="overlay-alias"');
      expect(body).toContain('aria-label="Overlay container calls">[]');
      expect(body.toLowerCase()).not.toMatch(/get(?:popup|tooltip)container=/);
    });
  }

  it('exposes the original alias and the selected getter to Tooltip semantic callbacks', () => {
    const alias = vi.fn(() => { throw new Error('Unexpected SSR alias call'); });
    const primary = vi.fn(() => { throw new Error('Unexpected SSR primary call'); });
    const children = createRawSnippet(() => ({
      render: () => '<button type="button">Tooltip trigger</button>'
    }));

    for (const getPopupContainer of [undefined, primary]) {
      const classNames = vi.fn(({ props }: { props: TooltipSemanticProps; }) => ({
        root: props.getTooltipContainer === alias
          && props.getPopupContainer === (getPopupContainer ?? alias) ? 'verified-getters' : ''
      }));

      const { body } = render(Tooltip, { props: {
        title: 'Tooltip content',
        open: true,
        children,
        getPopupContainer,
        getTooltipContainer: alias,
        classNames
      } });

      expect(classNames).toHaveBeenCalled();
      expect(body).toContain('verified-getters');
      expect(body).toMatch(/role="tooltip"[^>]*\shidden(?:[=\s>])/);
    }

    expect(alias).not.toHaveBeenCalled();
    expect(primary).not.toHaveBeenCalled();
  });
});
