import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import Fixture from './ChoicePopupStyleFixture.svelte';
import reference from '../../reference/ant-design-choice-popup-style-reference.json'
  with { type: 'json' };

const target = document.getElementById('root');
const name = new URLSearchParams(location.search).get('profile') ?? 'select';
const profile = reference.cases.find(item => item.profile.id === name)?.profile;
if (!target || !profile) {
  throw new Error('The popup styles fixture requires a root and a known profile');
}

mount(Fixture, { target, props: { profile: { ...profile, cssText: location.search.includes('css=1') } } });
