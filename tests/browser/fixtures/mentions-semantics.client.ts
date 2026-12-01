import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import Fixture from './MentionsSemanticFixture.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing Mentions semantic fixture');
}
const query = new URLSearchParams(location.search);
const profile = query.get('mentions-semantics') ?? 'live';
const props = { profile, cssObjects: query.has('css-objects') };
if (query.has('ssr')) {
  // The test sets the focus on the editor from the server mark-up.
  target.addEventListener('hydrate-mentions-semantics', () => {
    hydrate(Fixture, { target, props, recover: false });
    target.dataset.hydrated = 'true';
  }, { once: true });
  target.dataset.hydrationReady = 'true';
}
else {
  mount(Fixture, { target, props });
}
