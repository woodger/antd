import { render } from 'svelte/server';
import type { ContentPhase, UploadListContentProfile } from '../upload/upload-list-content-driver';
import UploadListContentFixture from './UploadListContentFixture.svelte';

/** Renders the same controlled list used by the browser fixture. */
export function renderUploadListContent(profile: UploadListContentProfile, initialPhase?: ContentPhase) {
  return render(UploadListContentFixture, { props: { profile, initialPhase } });
}
