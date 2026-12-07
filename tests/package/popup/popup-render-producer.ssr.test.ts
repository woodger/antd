import { render } from 'svelte/server';
import { expect, it } from 'vitest';
import Fixture from '../../browser/fixtures/PopupRenderProducerFixture.svelte';
import { popupProducerProfiles } from '../../browser/popup-render-producer-driver';

it.each(popupProducerProfiles)('keeps the closed %s producer lazy on the server', profile => {
  const observed: string[] = [];
  const { body } = render(Fixture, { props: { profile, observed } });

  expect(body).toContain('id="popup-producer-fixture"');
  expect(body).not.toContain('data-popup-meta');
  expect(observed).toEqual([]);
});
