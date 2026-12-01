import { render } from 'svelte/server';
import { expect, it } from 'vitest';
import { Tabs, type TabsProps, type TabsType } from '@woodger/antd';
import reference from '../../reference/ant-design-tabs-items-reference.json';

for (const specimen of reference.ssr) {
  it(`renders empty ${specimen.type} Tabs with hideAdd=${specimen.hideAdd ?? false}`, () => {
    const props: TabsProps = {
      id: 'empty-items', type: specimen.type as TabsType, hideAdd: specimen.hideAdd,
      locale: { addAriaLabel: 'Add section' },
      classNames: ({ props }) => ({ root: 'size-' + props.items.length })
    };
    const omitted = render(Tabs, { props }).body;
    const undefinedItems = render(Tabs, { props: { ...props, items: undefined } }).body;
    const emptyItems = render(Tabs, { props: { ...props, items: [] } }).body;
    const hasAdd = specimen.html.includes('aria-label="Add section"');

    expect(omitted).toBe(undefinedItems);
    expect(omitted).toBe(emptyItems);
    expect(omitted.includes('aria-label="Add section"')).toBe(hasAdd);
    expect(omitted).toContain('size-0');
    expect(omitted).toContain('data-ant-tabs-part="empty"');
    expect(omitted).not.toContain('role="tab"');
    expect(omitted).not.toContain('role="tabpanel"');
  });
}
