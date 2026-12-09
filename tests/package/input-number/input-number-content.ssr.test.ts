import type { InputNumberContent, InputNumberProps, RenderEmptyContent } from '@woodger/antd';
import { render } from 'svelte/server';
import { expect, expectTypeOf, it } from 'vitest';
import Fixture from '../../browser/fixtures/InputNumberContentFixtures.svelte';
import HandlersFixture from '../../browser/fixtures/InputNumberHandlersFixture.svelte';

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

it('renders direct step handlers without exposing their props on the editor', () => {
  expectTypeOf<InputNumberProps['upHandler']>().toEqualTypeOf<InputNumberContent>();
  expectTypeOf<InputNumberProps['downHandler']>().toEqualTypeOf<InputNumberContent>();
  const { body: direct } = render(HandlersFixture, { props: { mode: 'input', initialStage: 1 } });
  const { body: empty } = render(HandlersFixture, { props: { mode: 'spinner', initialStage: 2 } });

  expect(direct).toContain('data-step-content="direct-up"');
  expect(direct).toContain('data-step-content="nested-down"');
  expect(direct).not.toContain('data-step-content="nested-up"');
  expect(empty).toContain('ant-input-number-action-up-inner');
  expect(empty).toContain('ant-input-number-action-down-inner');
  expect(empty).not.toContain('data-step-content');
  expect(direct + empty).not.toMatch(/\s(?:up|down)handler=/i);
});
