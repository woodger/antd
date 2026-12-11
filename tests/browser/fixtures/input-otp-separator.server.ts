import { render } from 'svelte/server';
import Fixture from './InputOTPSeparatorFixture.svelte';

/** Получает разметку OTP с вложенными разделителями для строгой гидратации. */
export function renderOtpSeparators() {
  return render(Fixture);
}
