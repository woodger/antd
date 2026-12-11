import { render } from 'svelte/server';
import Fixture from './FormRenderValuesFixture.svelte';
import type { FormRenderProfile } from '../form/form-render-values-driver';

/** Получает SSR-разметку выбранного сценария для строгой гидратации. */
export function renderFormValues(profile: FormRenderProfile) {
  return render(Fixture, { props: { profile } });
}
