// Mounts the packaged Cascader or attaches it to the server-rendered editor.
import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import CascaderEditorFixtures from './CascaderEditorFixtures.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing Cascader editor fixture root');
}

const query = new URLSearchParams(location.search);
const requested = query.get('profile');
const profile = requested === 'multiple' || requested === 'controlled' || requested === 'tag'
  || requested === 'trigger' || requested === 'snippet' || requested === 'keys-input'
  || requested === 'keys-textarea' ? requested : 'single';
document.documentElement.dir = profile === 'multiple' || profile === 'trigger' ? 'rtl' : 'ltr';

if (query.has('hydrate')) {
  target.addEventListener('hydrate-cascader-editor', () => {
    hydrate(CascaderEditorFixtures, { target, props: { profile, initiallyOpen: true }, recover: false });
    target.dataset.hydrated = 'true';
  }, { once: true });
  target.dataset.hydrationReady = 'true';
}
else {
  mount(CascaderEditorFixtures, { target, props: { profile } });
}
