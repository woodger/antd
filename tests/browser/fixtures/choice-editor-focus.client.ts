import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import Fixture, { type ChoiceEditorFocusProfile } from './ChoiceEditorFocusFixture.svelte';
import reference from '../../reference/ant-design-choice-editor-focus-settings-observation.json'
  with { type: 'json' };

const target = document.getElementById('root');
const outside = document.getElementById('outside');
const query = new URLSearchParams(location.search);
const name = query.get('profile') ?? 'select-default';
const samples = [...reference.react, ...reference.additionalReact.captures];
const sample = samples.find(({ profile }) => profile.family + '-' + profile.kind === name);

if (!target || !outside || !sample) {
  throw new Error('Editor focus settings require a root, an outside control and a known profile');
}

const { profile } = sample;
outside.focus();
if (query.has('hydrate')) {
  prepareHydration(target, profile);
}
else {
  mount(Fixture, { target, props: { profile, native: query.has('native') } });
}

/** Hydrates the matching SSR fixture only after the test has recorded the original DOM. */
function prepareHydration(target: HTMLElement, profile: ChoiceEditorFocusProfile) {
  target.dataset.hydration = 'ready';
  target.addEventListener('hydrate-editor-focus', hydrateEditor, { once: true });

  /** Claims the server editor without permitting a replacement. */
  function hydrateEditor() {
    hydrate(Fixture, { target, recover: false, props: { profile } });
    target.dataset.hydration = 'complete';
  }
}
