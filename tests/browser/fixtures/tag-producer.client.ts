import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import { tagProducerFamilies, tagProducerProfiles } from '../select/tag-producer-driver';
import TagPlaceholderFixture from './TagPlaceholderFixture.svelte';
import TagProducerFixture from './TagProducerFixture.svelte';

const query = new URLSearchParams(location.search);
const family = tagProducerFamilies.find(item => item === query.get('family'));
const profile = [...tagProducerProfiles, 'responsive' as const].find(item => item === query.get('profile'));
const placeholder = query.get('profile') === 'placeholder' || query.get('profile') === 'placeholder-responsive';
const target = document.getElementById('root');
if (!target || !family || !(profile || placeholder)) {
  throw new Error('Missing the tag producer family, profile, or mount target');
}

if (placeholder) {
  const props = { family, responsive: query.get('profile') === 'placeholder-responsive' };
  if (query.has('hydrate')) {
    hydrate(TagPlaceholderFixture, { target, props, recover: false });
    target.dataset.hydrated = 'true';
  }
  else {
    mount(TagPlaceholderFixture, { target, props });
  }
}
else if (profile && query.has('hydrate')) {
  hydrate(TagProducerFixture, { target, props: { family, profile }, recover: false });
  target.dataset.hydrated = 'true';
}
else if (profile) {
  mount(TagProducerFixture, { target, props: { family, profile } });
}
