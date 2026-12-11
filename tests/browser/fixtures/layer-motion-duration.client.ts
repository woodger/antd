import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import { layerDurationProfiles } from '../motion/layer-motion-duration-driver';
import LayerMotionDurationFixture from './LayerMotionDurationFixture.svelte';

const query = new URLSearchParams(location.search);
const profile = layerDurationProfiles.find(name => name === query.get('profile'));
const target = document.getElementById('root');
if (!profile || !target) throw new Error('Missing the layer duration example or its mount target');

mount(LayerMotionDurationFixture, { target, props: { profile } });
