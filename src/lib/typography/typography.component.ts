import TypographyRoot from './Typography.svelte';
import Text from './TypographyText.svelte';
import Link from './TypographyLink.svelte';
import Title from './TypographyTitle.svelte';
import Paragraph from './TypographyParagraph.svelte';

const Typography: typeof TypographyRoot & {
  Text: typeof Text;
  Link: typeof Link;
  Title: typeof Title;
  Paragraph: typeof Paragraph;
} = Object.assign(TypographyRoot, { Text, Link, Title, Paragraph });
type Typography = TypographyRoot;

export default Typography;
