import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import { Card } from '@woodger/antd';

describe('Card tab ownership in the public package', () => {
  it('renders the current owner before defaults and lets a top-level key take precedence', () => {
    const tabList = [
      { key: 'alpha', label: 'Alpha' },
      { key: 'beta', label: 'Beta' },
      { key: 'gamma', label: 'Gamma' }
    ];
    const tabProps = { id: 'card-owner', activeKey: 'beta', defaultActiveKey: 'gamma' };
    const onTabChange = () => { throw new Error('SSR must not emit tab changes'); };
    const props = { tabList, tabProps, onTabChange };
    const nested = render(Card, { props }).body;
    const top = render(Card, { props: { ...props, activeTabKey: 'alpha' } }).body;

    expect(nested).toMatch(/<button[^>]+data-tabs-key="beta"[^>]+aria-selected="true"/);
    expect(top).toMatch(/<button[^>]+data-tabs-key="alpha"[^>]+aria-selected="true"/);
  });
});
