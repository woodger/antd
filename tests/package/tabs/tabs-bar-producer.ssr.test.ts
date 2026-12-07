import { render } from 'svelte/server';
import { expect, it } from 'vitest';
import { Tabs } from '@woodger/antd';
import Fixture from '../../browser/fixtures/TabsBarProducerFixture.svelte';

it('renders the default bar with a wrapper, forwarded CSS layers, and authored tabs during SSR', () => {
  const { body } = render(Fixture);
  const markup = body.replace(/<!--[\s\S]*?-->/g, '');

  expect(markup).toMatch(/data-bar-props[^>]*>producer-tabs\/1\/top\/16<\/output>\s*0/);
  expect(markup).toMatch(/data-produced-bar-wrapper[^>]*>[\s\S]*?class="[^"]*computed-default-bar/);
  expect(markup).toMatch(/computed-default-bar[^>]*style="[^"]*padding-top:\s*6px/);
  expect(markup).toContain('background-color:#e6f4ff');
  expect(markup).toContain('data-produced-tab="6"');
  expect(markup).toContain('aria-label="Panel one draft"');
});

it.each(['zero', 'empty'] as const)('renders %s in place of the default bar on the server', initial => {
  const { body } = render(Fixture, { props: { initial } });
  const markup = body.replace(/<!--[\s\S]*?-->/g, '');

  expect(markup).not.toContain('computed-default-bar');
  expect(markup).not.toContain('ant-tabs-nav');
  expect(markup).toContain('aria-label="Panel one draft"');
  expect(/id="producer-tabs"[^>]*>\s*0/.test(markup)).toBe(initial === 'zero');
});

it('accepts the default bar directly with its incoming settings', () => {
  const { body } = render(Tabs, { props: {
    items: [{ key: 'item', label: 'One item' }], renderTabBar: { render: (props, bar) => bar(props) }
  } });

  expect(body).toContain('role="tab"');
  expect(body).toContain('One item');
});
