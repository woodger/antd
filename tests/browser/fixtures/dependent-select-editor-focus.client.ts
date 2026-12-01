import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import Fixture from './DependentSelectEditorFocusFixture.svelte';
import reference from '../../reference/ant-design-dependent-select-editor-focus-observation.json'
  with { type: 'json' };
import focusEvents from '../../reference/ant-design-cascader-focus-events-reference.json'
  with { type: 'json' };

const target = document.getElementById('root');
const outside = document.getElementById('outside');
const query = new URLSearchParams(location.search);
const kind = query.get('profile') ?? 'default';
const family = query.get('family') ?? 'tree-select';
const sequence = focusEvents.cases.find(item => item.profile.id === query.get('sequence'))?.profile;
const sample = reference.react.find(item => item.profile.family === family && item.profile.kind === kind);
const profile = sequence ? { family: 'cascader', kind: 'sequence', initial: Boolean(sequence.autoFocus) }
  : sample?.profile;
if (!target || !outside || !profile) {
  throw new Error('Editor focus requires a mount target, outside control and known profile');
}

const props = { profile, native: query.has('native'), sequence };
outside.focus();
if (query.has('hydrate')) {
  const root = target;
  root.dataset.hydration = 'ready';
  root.addEventListener('hydrate-owner-focus', () => {
    hydrate(Fixture, { target: root, recover: false, props });
    root.dataset.hydration = 'complete';
  }, { once: true });
}
else {
  mount(Fixture, { target, props });
}
