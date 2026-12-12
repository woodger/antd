import { render } from 'svelte/server';
import { describe, it, expect, vi } from 'vitest';
import { TreeSelect } from '@woodger/antd';
import TreeSelectFixtures from '../../browser/fixtures/TreeSelectFixtures.svelte';
import tabFocusReference from '../../reference/ant-design-tree-select-tab-focus-reference.json';

describe('TreeSelect SSR', () => {
  it.each([
    { notFoundContent: null, expanded: false },
    { notFoundContent: false, expanded: false },
    { notFoundContent: '', expanded: false },
    { notFoundContent: 0, expanded: true },
    { notFoundContent: 'Loading', expanded: true }
  ])('keeps the query while waiting for data with $notFoundContent', ({
    notFoundContent, expanded
  }) => {
    const onOpenChange = vi.fn();
    const onSearch = vi.fn();

    const { body } = render(TreeSelect, {
      props: {
        treeData: [], open: true, notFoundContent,
        showSearch: { searchValue: 'pending', onSearch }, onOpenChange
      }
    });

    expect(body).toContain(`aria-expanded="${expanded}"`);
    expect(body).toContain('value="pending"');
    expect(body).not.toContain('aria-live="assertive"');
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(onSearch).not.toHaveBeenCalled();
  });

  it('keeps the open tree when a query filters out every supplied node', () => {
    const { body } = render(TreeSelect, {
      props: {
        treeData: [{ value: 'one', title: 'One' }], defaultOpen: true,
        notFoundContent: null, showSearch: { searchValue: 'missing' }
      }
    });

    expect(body).toContain('aria-expanded="true"');
    expect(body).toContain('value="missing"');
    expect(body).not.toContain('role="treeitem"');
  });

  it(
    'renders scalar labels, raw form values and tree popup semantics',
    () => {
      const body = render(
        TreeSelect,
        { props: { treeData: [{ value: 0, title: 'Zero' }], value: 0, name: 'parent' } }
      ).body;

      expect(body).toContain('value="Zero"');
      expect(body).toContain('type="hidden" name="parent" value="0"');
      expect(body).toContain('aria-haspopup="tree"');
      expect(body).not.toContain('role="tree"');
    }
  );
  it(
    'renders strategies and gives controlled null priority over defaults',
    () => {
      const data = [{ value: 'p', title: 'Parent', children: [{ value: 'a', title: 'Alpha' }] }];
      const body = render(
        TreeSelect,
        {
          props: {
            treeData: data,
            treeCheckable: true,
            value: ['p'],
            showCheckedStrategy: 'SHOW_PARENT'
          }
        }
      ).body;

      expect(body).toContain('Parent');
      expect(body).not.toContain('Alpha');
      expect(
        render(TreeSelect, { props: { treeData: data, value: null, defaultValue: 'p' } }).body
      ).not
        .toContain('value="Parent"');
    }
  );
  it(
    'renders an initially open popup hidden and does not load on the server',
    () => {
      const load = vi.fn(() => Promise.resolve());
      const body = render(
        TreeSelect,
        {
          props: {
            treeData: [{ value: 'p', title: 'Parent', isLeaf: false }],
            defaultOpen: true,
            treeDefaultExpandedKeys: ['p'],
            loadData: load
          }
        }
      ).body;

      expect(body).toContain('role="tree"');
      expect(body).toContain('popover="manual" hidden');
      expect(load).not.toHaveBeenCalled();
    }
  );

  it.each(tabFocusReference.server)(
    'renders the multiple query with open=$open and autoClearSearchValue=$autoClearSearchValue',
    settings => {
      const onSearch = vi.fn();
      const searchValue = 'beta';
      const { body } = render(TreeSelect, { props: {
        id: 'multiple-query', multiple: true, open: settings.open,
        showSearch: { searchValue, autoClearSearchValue: settings.autoClearSearchValue, onSearch }
      } });

      // The native SSR shell prepares the query of an initially open panel before hydration.
      const query = settings.open ? searchValue : settings.query;
      const editor = body.match(/<input\b[^>]*\bid="multiple-query"[^>]*>/)?.[0];
      expect(editor).toContain(`value="${query}"`);
      expect(onSearch).toHaveBeenCalledTimes(settings.searchCalls);
    }
  );

  it(
    'renders fixture state without browser APIs or timers',
    () => {
      vi.useFakeTimers();
      try {
        const body = render(TreeSelectFixtures).body;
        expect(body).toContain('value="Alpha"');
        expect(body).toContain('value="Zero"');
        expect(vi.getTimerCount()).toBe(0);
      } finally { vi.useRealTimers(); }
    }
  );
  it('uses explicit default expansion keys before expand-all in the initial popup', () => {
    const props = {
      treeData: [{
        value: 'parent', title: 'Parent', children: [{ value: 'leaf', title: 'Child row' }]
      }],
      open: true,
      treeDefaultExpandAll: true
    };

    const implicit = render(TreeSelect, { props }).body;
    const explicit = render(TreeSelect, { props: { ...props, treeDefaultExpandedKeys: [] } }).body;

    expect(implicit).toContain('Child row');
    expect(explicit).toContain('aria-expanded="false"');
    expect(explicit).not.toContain('Child row');
  });
});
