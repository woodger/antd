import { expect, it } from 'vitest';
import { Input, InputOTP, InputPassword, InputSearch, TextArea } from '@woodger/antd';

it('exports each Input variant as the same component under both public names', () => {
  expect(Input.OTP).toBe(InputOTP);
  expect(Input.Password).toBe(InputPassword);
  expect(Input.Search).toBe(InputSearch);
  expect(Input.TextArea).toBe(TextArea);
});
