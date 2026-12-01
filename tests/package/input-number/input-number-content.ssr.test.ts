import type { InputNumberContent, RenderEmptyContent } from '@woodger/antd';
import { render } from 'svelte/server';
import { expect, expectTypeOf, it } from 'vitest';
import Fixture from '../../browser/fixtures/InputNumberContentFixtures.svelte';

it('renders composed affixes and step icons with the serialized string-mode value', () => {
  expectTypeOf<readonly RenderEmptyContent[]>().toExtend<InputNumberContent>();
  const { body } = render(Fixture, { props: { profile: 'spinner' } });
  const markup = body.replace(/<!--.*?-->/g, '');

  expect(markup).toContain('Weight <b data-part="prefix">Initial</b> 0');
  expect(markup).toContain('Unit <small data-part="suffix">Initial</small> 0');
  expect(markup).toContain('Lower <i data-part="down">Initial</i> 0');
  expect(markup).toContain('Raise <em data-part="up">Initial</em> 0');
  expect(markup).toMatch(/<input[^>]*role="spinbutton"[^>]*value="1\.25"/);
  expect(markup).toMatch(/<input type="hidden" name="weight" value="1\.25"/);
});
