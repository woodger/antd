import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import Fixture from './CascaderSettingsFixtures.svelte';
import reference from '../../reference/ant-design-cascader-settings-reference.json'
  with { type: 'json' };

const target = document.getElementById('root');
const params = new URLSearchParams(location.search);
const name = params.get('profile') ?? 'full';
const profile = reference.cases.find(item => item.profile.id === name)?.profile;
if (!target || !profile) {
  throw new Error('The Cascader settings fixture requires a root and a known profile');
}

mount(Fixture, { target, props: { profile } });
