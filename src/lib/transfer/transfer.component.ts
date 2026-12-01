import TransferRoot from './Transfer.svelte';
import List from './TransferList.svelte';
import Search from './TransferSearch.svelte';
import Operation from './TransferOperation.svelte';
import type { TransferItem } from './transfer.types';

const Transfer: typeof TransferRoot & {
  List: typeof List;
  Search: typeof Search;
  Operation: typeof Operation;
} = Object.assign(TransferRoot, { List, Search, Operation });
type Transfer<RecordType extends object = TransferItem> = TransferRoot<RecordType>;

export default Transfer;
