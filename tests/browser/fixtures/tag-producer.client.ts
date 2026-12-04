import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import { tagProducerFamilies, tagProducerProfiles } from '../select/tag-producer-driver';
import TagProducerFixture from './TagProducerFixture.svelte';

const query = new URLSearchParams(location.search);
const family = tagProducerFamilies.find(item => item === query.get('family'));
const profile = [...tagProducerProfiles, 'responsive' as const].find(item => item === query.get('profile'));
const target = document.getElementById('root');
if (!target || !family || !profile) {
  throw new Error('Missing the tag producer family, profile, or mount target');
}

if (query.has('hydrate')) {
  hydrate(TagProducerFixture, { target, props: { family, profile }, recover: false });
  target.dataset.hydrated = 'true';
}
else {
  mount(TagProducerFixture, { target, props: { family, profile } });
}
