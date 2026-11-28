import StatisticRoot from './Statistic.svelte';
import Timer from './StatisticTimer.svelte';

const Statistic: typeof StatisticRoot & {
  Timer: typeof Timer;
} = Object.assign(StatisticRoot, { Timer });
type Statistic = StatisticRoot;

export default Statistic;
