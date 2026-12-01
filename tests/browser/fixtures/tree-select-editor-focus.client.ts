import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import Fixture, { type TreeSelectEditorFocusProfile } from './TreeSelectEditorFocusFixture.svelte';
import reference from '../../reference/ant-design-dependent-select-editor-focus-observation.json'
  with { type: 'json' };

const target = document.getElementById('root');
const outside = document.getElementById('outside');
const query = new URLSearchParams(location.search);
const kind = query.get('profile') ?? 'default';
const sample = reference.react.find(({ profile }) => profile.family === 'tree-select' && profile.kind === kind);
if (!target || !outside || !sample) {
  throw new Error('The TreeSelect editor focus fixture requires a root, outside control and known profile');
}

const { profile } = sample;
outside.focus();
if (query.has('hydrate')) {
  prepareHydration(target, profile);
}
else {
  mount(Fixture, { target, props: { profile, native: query.has('native') } });
}

/** Installs the client once the test has recorded the server-rendered field. */
function prepareHydration(target: HTMLElement, profile: TreeSelectEditorFocusProfile) {
  target.dataset.hydration = 'ready';
  target.addEventListener('hydrate-owner-focus', hydrateOwner, { once: true });

  /** Claims the template with strict hydration. */
  function hydrateOwner() {
    hydrate(Fixture, { target, recover: false, props: { profile } });
    target.dataset.hydration = 'complete';
  }
}
