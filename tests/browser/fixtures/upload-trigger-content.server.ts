import { render } from 'svelte/server';
import type { UploadTriggerContentPhase, UploadTriggerContentProfile } from '../upload/upload-trigger-content-driver';
import UploadTriggerContentFixture from './UploadTriggerContentFixture.svelte';

/** Renders the trigger fixture before the native input is bound in the browser. */
export function renderUploadTriggerContent(
  profile: UploadTriggerContentProfile,
  initialPhase?: UploadTriggerContentPhase
) {
  return render(UploadTriggerContentFixture, { props: { profile, initialPhase } });
}
