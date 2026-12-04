import { Cascader, CascaderPanel, type CascaderContent, type CascaderProps } from '@woodger/antd';
import { render } from 'svelte/server';
import { describe, expect, expectTypeOf, it } from 'vitest';
import reference from '../../reference/ant-design-cascader-producers-reference.json' with { type: 'json' };
import CascaderFixedTagFixture from './CascaderFixedTagFixture.svelte';

type Place = { code: string; name: string; rank: number; };
const fieldNames = { value: 'code', label: 'name' } as const;
const options = [{ code: 'north', name: 'North', rank: 1 }] satisfies Place[];

describe('Cascader value-producing renderers in the built package', () => {
  it.each([false, true])('resolves a selected label and preserves the established SSR popup boundary (%s)',
    open => {
      const calls: unknown[][] = [];
      const props: CascaderProps<Place, false, 'code'> = {
        options, fieldNames, open, value: ['north'],
        displayRender: {
          render(labels, selected) {
            expectTypeOf(labels).toEqualTypeOf<CascaderContent[]>();
            expectTypeOf(selected).toEqualTypeOf<(Place | undefined)[]>();
            calls.push(['display', labels, selected[0] === options[0]]);
            return 'Visited ' + labels[0];
          }
        },
        optionRender: {
          render(option, { path }) {
            expectTypeOf(option).toEqualTypeOf<Place>();
            expectTypeOf(path).toEqualTypeOf<readonly Place[]>();
            calls.push(['option', option === options[0], path[0] === options[0]]);
            return 0;
          }
        }
      };

      const body = render(Cascader<Place, false, 'code'>, { props }).body;
      const markup = body.replace(/<!--.*?-->/g, '');

      expect(markup).toContain('title="Visited North">Visited North</span>');
      expect(calls).toEqual([['display', ['North'], true], ...(open ? [['option', true, true]] : [])]);
      expect(body.includes('ant-cascader-menu-item-content')).toBe(open);
    });

  it('runs a panel option producer and can compose the original content', () => {
    const body = render(CascaderPanel<Place, false, 'code'>, { props: {
      options, fieldNames, value: ['north'],
      optionRender: {
        render(option, { originNode, searchValue }) {
          expect(option).toBe(options[0]);
          expect(searchValue).toBe('');
          return ['Visited ', originNode, ' ', 0];
        }
      }
    } }).body.replace(/<!--.*?-->/g, '');

    expect(body).toContain('Visited North 0');
    expect(body).toMatch(/title="North"[^>]*aria-checked="true"/);
  });

  it('preserves unresolved option slots and an empty produced selection', () => {
    const body = render(Cascader<Place, false, 'code'>, { props: {
      options, fieldNames, value: ['missing'],
      displayRender: {
        render(labels, selected) {
          expect(labels).toEqual(['missing']);
          expect(selected).toEqual([undefined]);
          return undefined;
        }
      }
    } }).body;

    expect(body).toContain('selected-label');
    expect(body).not.toContain('title="missing"');
    expect(body).not.toContain('ant-select-content-has-value');
  });
});

describe('Cascader fixed tag counts in the built package', () => {
  it.each(reference.fixedTags.filter(entry => entry.limit !== 'NaN'))('mounts the source tags for $limit',
    ({ limit, mounted }) => {
      const { body } = render(CascaderFixedTagFixture, { props: { maxTagCount: Number(limit) } });
      const tags = Array.from(body.matchAll(/data-fixed-count-tag="([^"]+)"/g), entry => entry[1]);

      expect(tags).toEqual(mounted);
    });

  it('keeps selected tags reachable when the count is NaN', () => {
    const { body } = render(CascaderFixedTagFixture, { props: { maxTagCount: Number.NaN } });
    const tags = Array.from(body.matchAll(/data-fixed-count-tag="([^"]+)"/g), entry => entry[1]);

    expect(tags).toEqual(['a', 'b', 'c']);
  });
});
