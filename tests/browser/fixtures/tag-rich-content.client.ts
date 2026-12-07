import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import TagRichContentFixture from './TagRichContentFixture.svelte';
import { tagRichContentProfiles } from '../tag/tag-rich-content-driver';

const options = new URLSearchParams(location.search);
const profile = tagRichContentProfiles.find(entry => entry.id === options.get('case'));
const hydrating = options.has('hydrate');
const target = document.getElementById(hydrating ? 'root' : 'mount');
if (!profile || !target) {
  throw new Error('Missing Tag content case or mount target');
}

if (hydrating) {
  hydrate(TagRichContentFixture, { target, props: { profile }, recover: false });
  target.dataset.hydrated = 'true';
}
else {
  mount(TagRichContentFixture, { target, props: { profile } });
}
