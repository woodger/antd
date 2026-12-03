import { render } from 'svelte/server';
import { expect, it, vi } from 'vitest';
import Fixture from '../../browser/fixtures/FeedbackIconPrefixFixtures.svelte';

it('prepares decorative Message and Notification icons in the server queues', () => {
  vi.useFakeTimers();
  try {
    const { body, head } = render(Fixture, { props: { preload: true } });

    expect(body).toContain('Server loading');
    expect(body).toContain('Server notification');
    expect(body).toMatch(/<span[^>]*class="glyph glyph-loading glyph-spin[^>]*aria-hidden="true"/);
    expect(body).toContain('class="glyph glyph-info-circle');
    expect(body).toContain('class="glyph glyph-close ant-notification-notice-close-icon');
    expect(body).toContain('data-icon="loading"');
    expect(head).toMatch(/data-ant-svelte-theme="icon-prefix:glyph"[^>]*nonce="feedback-icon-nonce"/);
    expect(vi.getTimerCount()).toBe(0);
  }
  finally {
    vi.useRealTimers();
  }
});
