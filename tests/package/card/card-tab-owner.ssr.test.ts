import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import { Card } from '@woodger/antd';
import CardTabSizeFixture from '../../browser/fixtures/CardTabSizeFixture.svelte';
import { cardTabSizeCases, readCardTabSize } from '../../browser/fixtures/card-tab-size-cases';
import sizeReference from '../../reference/ant-design-card-tab-size-reference.json';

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

  for (const { id } of cardTabSizeCases) {
    it(`matches the upstream tab size for ${id}`, () => {
      const output = render(CardTabSizeFixture, { props: { initial: id } }).body;

      expect(readCardTabSize(output)).toBe(sizeReference.cases[id]);
    });
  }
});
