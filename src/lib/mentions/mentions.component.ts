import MentionsRoot from './Mentions.svelte';
import { getMentions } from './mentions.engine';

const Mentions: typeof MentionsRoot & {
  getMentions: typeof getMentions;
} = Object.assign(MentionsRoot, { getMentions });
type Mentions = MentionsRoot;

export default Mentions;
