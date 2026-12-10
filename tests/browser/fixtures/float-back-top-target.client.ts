import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import FloatBackTopTargetFixture from './FloatBackTopTargetFixture.svelte';

const target = document.getElementById('root');
if (!target) throw new Error('Missing the BackTop target fixture root');

mount(FloatBackTopTargetFixture, { target });
