import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import Fixture, { type ChoiceEditorLengthProfile } from './ChoiceEditorLengthFixture.svelte';
import reference from '../../reference/ant-design-choice-editor-length-reference.json'
  with { type: 'json' };

const target = document.getElementById('root');
const query = new URLSearchParams(location.search);
const name = query.get('profile') ?? 'auto-complete';
const result = reference.cases.find(item => item.profile.id === name)?.profile;
if (!target || !result) {
  throw new Error('The editor length fixture requires a root and a known profile');
}

const profile: ChoiceEditorLengthProfile = query.has('native') ? { ...result, nativeLimit: 1 } : result;
if (query.has('hydrate')) {
  prepareHydration(target, profile);
}
else {
  mount(Fixture, { target, props: { profile } });
}

/** Claims the freshly rendered textarea with recovery disabled. */
function prepareHydration(target: HTMLElement, profile: ChoiceEditorLengthProfile) {
  target.dataset.hydration = 'ready';
  target.addEventListener('hydrate-editor-length', hydrateEditor, { once: true });

  /** Signals that the editor now has its client behavior. */
  function hydrateEditor() {
    hydrate(Fixture, { target, recover: false, props: { profile } });
    target.dataset.hydration = 'complete';
  }
}
