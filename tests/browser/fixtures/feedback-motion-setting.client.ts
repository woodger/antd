import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import { feedbackMotionProfiles } from '../notice/feedback-motion-setting-driver';
import FeedbackMotionSettingFixture from './FeedbackMotionSettingFixture.svelte';

const query = new URLSearchParams(location.search);
const profile = feedbackMotionProfiles.find(name => name === query.get('profile'));
const target = document.getElementById('root');
if (!profile || !target) throw new Error('Missing the feedback motion example or its mount target');

mount(FeedbackMotionSettingFixture, { target, props: { profile } });
