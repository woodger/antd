import { render } from 'svelte/server';
import { expect, it } from 'vitest';
import Fixture from '../../browser/fixtures/RateIconPrefixFixtures.svelte';

it('renders both star layers in the inherited icon namespace and preserves authored marks', () => {
  const { body, head } = render(Fixture);

  expect(body.match(/glyph glyph-star/g)).toHaveLength(8);
  expect(body.match(/anticon anticon-star/g)).toHaveLength(2);
  expect(body.match(/data-icon="star"/g)).toHaveLength(10);
  expect(body.match(/class="authored-mark" data-rate-authored/g)).toHaveLength(2);
  expect(body).toContain('ant-rate-star-half');
  expect(head).toMatch(
    /<style[^>]*data-ant-svelte-theme="icon-prefix:glyph"[^>]*nonce="rate-icon-nonce"/
  );
});
