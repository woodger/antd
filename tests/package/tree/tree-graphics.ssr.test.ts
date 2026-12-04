import { describe, expect, expectTypeOf, it } from 'vitest';
import type { DirectoryTreeProps, TreeBasicDataNode, TreeIconContent, TreeProps } from '@woodger/antd';
import reference from '../../reference/ant-design-tree-graphics-reference.json' with { type: 'json' };
import registry from '../../porting-registry';
import { renderTreeGraphics } from '../../browser/fixtures/tree-graphics.server';
import { treeGraphicProfiles } from '../../browser/tree/tree-graphics-driver';

describe('Tree graphics in the public package', () => {
  it('exposes the structured slots and computes artwork from typed node data', () => {
    type Row = { caption: string; };
    const parts = ['Branch ', [0, false, null]] as const;

    expectTypeOf(parts).toExtend<TreeIconContent<Row>>();
    expectTypeOf<TreeProps<Row>['icon']>().toEqualTypeOf<TreeIconContent<Row>>();
    expectTypeOf<DirectoryTreeProps<Row>['switcherIcon']>().toEqualTypeOf<TreeIconContent<Row>>();
    expectTypeOf<TreeBasicDataNode<Row>['switcherIcon']>().toEqualTypeOf<TreeIconContent<Row>>();
    expectTypeOf<Extract<TreeIconContent<Row>, { render: unknown; }>['render']>()
      .parameter(0).toHaveProperty('caption').toEqualTypeOf<string>();
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version,
      revision: registry.upstream.revision
    });
  });

  it.each(treeGraphicProfiles)('renders the four authored slots of $id before hydration', profile => {
    const { body } = renderTreeGraphics(profile);
    const markup = body.replace(/<!--[\s\S]*?-->/g, '');

    expect(markup).toContain('(<i data-tree-graphic="row">I</i>0)');
    expect(markup).toContain('[<em data-tree-graphic="branch">B</em>0]');
    expect(markup).toContain('{<em data-tree-graphic="leaf">L</em>0}');
    expect(markup).toContain('[<strong data-tree-graphic="own">O</strong>0]');
    expect(markup).toContain('<output id="tree-graphics-events">[]</output>');
  });

  it('omits a false per-node switcher and restores the default for an undefined shared result', () => {
    const { body } = renderTreeGraphics(treeGraphicProfiles[0], 'computed');
    const markup = body.replace(/<!--[\s\S]*?-->/g, '');

    expect(markup.match(/<button [^>]*data-ant-tree-switcher/g)).toHaveLength(2);
    expect(markup).toContain('data-icon="plus-square"');
    expect(markup).toContain('>R0</button>');
    expect(markup).toContain('>L0</span>');
  });
});
