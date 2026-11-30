import { render } from 'svelte/server';
import NoticeArrayCase from './NoticeArrayCase.svelte';
import type { NoticeArrayProfile } from './notice-arrays.types';

/** Preloads a notice while leaving its native popover closed on the server. */
export function renderNoticeArrays(sample: NoticeArrayProfile) {
  return render(NoticeArrayCase, { props: { sample, initiallyOpen: true } });
}
