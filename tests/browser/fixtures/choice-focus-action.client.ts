import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import Fixture from './ChoiceFocusActionFixture.svelte';
import reference from '../../reference/ant-design-choice-focus-action-reference.json'
  with { type: 'json' };

const target = document.getElementById('root');
const name = new URLSearchParams(location.search).get('profile') ?? 'select-focus';
const profile = reference.cases.find(item => item.profile.id === name)?.profile;
if (!target || !profile) {
  throw new Error('The focus action fixture requires a root and a known profile');
}

mount(Fixture, { target, props: { profile } });
