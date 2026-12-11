import {
  Collapse, type CollapseConfig, type CollapseExpandIconRenderer, type CollapseProps
} from '@woodger/antd';
import { render } from 'svelte/server';
import { expect, expectTypeOf, it } from 'vitest';
import {
  collapseIconPlainResults, collapseIconPrefix, readCollapseIconMarkup
} from '../../browser/collapse/collapse-expand-icon-driver';
import reference from '../../reference/ant-design-collapse-expand-icon-reference.json';

const attributes = { class: 'authored-glyph', 'data-authored-icon': 'ssr' };
const values = {
  ...collapseIconPlainResults,
  em: { tag: 'em', attributes, children: 'Mark' },
  svg: { tag: 'svg', attributes, children: 'Mark' },
  img: { tag: 'img', attributes: { ...attributes, src: 'sample.png', alt: 'Mark' } },
  button: { tag: 'button', attributes, children: 'Mark' }
} satisfies Record<string, ReturnType<CollapseExpandIconRenderer['render']>>;

expectTypeOf<CollapseConfig['expandIcon']>().toEqualTypeOf<CollapseProps['expandIcon']>();

it.each(Object.entries(values))('matches React expandIcon for %s during SSR', (mode, value) => {
  const sample = reference.ssr.find(entry => entry.mode === mode);
  if (!sample) {
    throw new Error(`Missing published Collapse icon result for ${mode}`);
  }

  const calls: unknown[] = [];
  const { body } = render(Collapse, { props: {
    prefixCls: collapseIconPrefix,
    defaultActiveKey: ['a'],
    items: [
      { key: 'a', label: 'Alpha', children: 'Body', collapsible: 'icon' },
      { key: 'b', label: 'Beta', showArrow: false }
    ],
    expandIcon: { render(info) {
      calls.push([info.panelKey, info.header, info.isActive, info.collapsible ?? null,
        info.showArrow ?? null, info.prefixCls, typeof info.onItemClick]);
      return value;
    } }
  } });

  expect(calls).toEqual(sample.calls);
  expect(readCollapseIconMarkup(body)).toEqual(sample.view);
  if (mode === 'button') {
    expect(body).toMatch(/<button\b[^>]*data-authored-icon="ssr"[^>]*data-collapse-trigger="a"/);
    expect(body).not.toMatch(/<button\b(?:(?!<\/button>)[\s\S])*<button\b/);
  }
  else if (mode === 'nested') {
    expect(body.replace(/<!--[\s\S]*?-->/g, '')).toContain('Plain glyph0');
  }
  else if (mode === 'img') {
    expect(body).toContain('src="sample.png"');
    expect(body).toContain('alt="Mark"');
  }
});
