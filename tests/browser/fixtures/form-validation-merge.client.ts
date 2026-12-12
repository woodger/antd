// Mounts a merge and validation profile against the locally built package.
import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import { formMergeValidationCases } from '../form/form-validation-merge-driver';
import Fixture from './FormValidationMergeFixture.svelte';

const root = document.getElementById('root');
const query = new URLSearchParams(location.search);
const id = query.get('profile');
const profile = formMergeValidationCases.find(item => item.id === id);
if (!root || !profile) {
  throw new Error('Missing Form validation merge profile');
}

mount(Fixture, { target: root, props: { profile } });
