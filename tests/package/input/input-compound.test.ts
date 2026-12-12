import { expect, it } from 'vitest';
import { Input, InputOTP, InputPassword, InputSearch, TextArea } from '@woodger/antd';

it.each([
  ['OTP', InputOTP],
  ['Password', InputPassword],
  ['Search', InputSearch],
  ['TextArea', TextArea]
] as const)('exports %s independently of Input', (key, component) => {
  expect(typeof component).toBe('function');
  expect(component).not.toBe(Input);
  expect(Input).not.toHaveProperty(key);
});
