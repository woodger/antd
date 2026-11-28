import CardRoot from './Card.svelte';
import Grid from './CardGrid.svelte';
import Meta from './CardMeta.svelte';

const Card: typeof CardRoot & {
  Grid: typeof Grid;
  Meta: typeof Meta;
} = Object.assign(CardRoot, { Grid, Meta });
type Card = CardRoot;

export default Card;
