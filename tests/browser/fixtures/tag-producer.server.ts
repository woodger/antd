import { render } from 'svelte/server';
import type { TagProducerFamily } from '../select/tag-producer-driver';
import TagProducerFixture from './TagProducerFixture.svelte';

/** Supplies the ordinary and overflow tags as server markup for strict hydration. */
export function renderTagProducer(family: TagProducerFamily) {
  return render(TagProducerFixture, { props: { family, profile: 'fixed' } });
}
