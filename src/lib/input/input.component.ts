import InputRoot from './Input.svelte';
import InputSearch from './InputSearch.svelte';
import TextArea from './TextArea.svelte';
import InputPassword from './InputPassword.svelte';
import InputOTP from './InputOTP.svelte';

const Input: typeof InputRoot & {
  Search: typeof InputSearch;
  TextArea: typeof TextArea;
  Password: typeof InputPassword;
  OTP: typeof InputOTP;
} = Object.assign(InputRoot, {
  Search: InputSearch,
  TextArea,
  Password: InputPassword,
  OTP: InputOTP
});
type Input = InputRoot;

export default Input;
