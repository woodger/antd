import { createRawSnippet, type Snippet } from 'svelte';
import { render } from 'svelte/server';
import { expect, expectTypeOf, it } from 'vitest';
import { Input, InputOTP, type InputOTPProps, type InputOTPSeparatorContent } from '@woodger/antd';
import reference from '../../reference/ant-design-input-otp-separator-reference.json';

const staticPart = createRawSnippet(() => ({ render: () => '<b data-gap-piece="static">Static</b>' }));
const indexPart = createRawSnippet<[number]>(readIndex => {
  const index = readIndex();
  return { render: () => `<b data-gap-piece="${index}">${index}</b>` };
});
const samples: Record<string, InputOTPProps['separator']> = {
  omitted: undefined,
  undefined,
  null: null,
  false: false,
  'empty-text': '',
  true: true,
  zero: 0,
  'empty-array': [],
  'empty-children': [false, [null, undefined, '']],
  element: [staticPart],
  nested: [false, [0, staticPart], ' /Static']
};

expectTypeOf(staticPart).toExtend<Snippet<[number]>>();
expectTypeOf<InputOTPProps['separator']>().toEqualTypeOf<
  Exclude<InputOTPSeparatorContent, Snippet<[number]>>
  | ((index: number) => InputOTPSeparatorContent | undefined) | undefined
>();

it.each(reference.ssr)('matches server separator content for $id', ({ id, length, calls, separators }) => {
  const received: number[] = [];
  const separator = Object.hasOwn(samples, id) ? samples[id] : (index: number) => {
    received.push(index);
    const parts = [null, [false, [0, indexPart]], [], false] satisfies InputOTPSeparatorContent[];
    return parts[index];
  };
  const props = id === 'omitted' ? { length } : { length, separator };
  expect(Input).not.toHaveProperty('OTP');
  const { body } = render(InputOTP, { props });
  const spans = body.matchAll(/<span class="ant-otp-separator"[^>]*>(.*?)<\/span>/gs);
  const content = Array.from(spans, match => match[1].replace(/<!--[\s\S]*?-->/g, ''));

  expect(content).toEqual(separators);
  expect(received).toEqual(calls);
  expect(body.match(/aria-label="OTP Input /g) ?? []).toHaveLength(length);
});
