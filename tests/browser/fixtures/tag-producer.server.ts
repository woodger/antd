import { render } from 'svelte/server';
import type { TagProducerFamily } from '../select/tag-producer-driver';
import TagPlaceholderFixture from './TagPlaceholderFixture.svelte';
import TagProducerFixture from './TagProducerFixture.svelte';

/** Supplies the ordinary and overflow tags as server markup for strict hydration. */
export function renderTagProducer(family: TagProducerFamily) {
  return render(TagProducerFixture, { props: { family, profile: 'fixed' } });
}

/** Supplies computed omitted values and renderable labels for strict hydration. */
export function renderTagPlaceholder(family: TagProducerFamily) {
  return render(TagPlaceholderFixture, { props: { family, responsive: false } });
}
