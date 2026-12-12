// Cache themes by algorithm identity and order. A node may hold both a complete
// chain and the prefix of a longer chain. Evict only the least recently used entry.
import { DerivativeTheme } from './theme-derivative';
import type { MappingAlgorithm } from './theme-token.types';

interface ThemeCacheNode {
  map?: Map<MappingAlgorithm, ThemeCacheNode>;
  value?: [DerivativeTheme, number];
}

const cache = new Map<MappingAlgorithm, ThemeCacheNode>();
let keys: (readonly MappingAlgorithm[])[] = [];
let callCount = 0;

// A partial match cannot supply the theme for a longer chain.
function getEntry(algorithms: readonly MappingAlgorithm[]) {
  let node: ThemeCacheNode | undefined = { map: cache };
  algorithms.forEach(algorithm => {
    node = node?.map?.get(algorithm);
  });

  return node?.value;
}

// Prune empty branches on the way back up, keeping shared prefixes and descendants.
function deletePath(
  current: Map<MappingAlgorithm, ThemeCacheNode>,
  path: readonly MappingAlgorithm[]
) {
  const algorithm = path[0];
  const node = current.get(algorithm);
  if (!node) {
    throw new Error('Missing algorithm in cached theme path');
  }

  if (path.length === 1) {
    if (!node.map) {
      current.delete(algorithm);
    }
    else {
      current.set(algorithm, { map: node.map });
    }
    return;
  }

  if (!node.map) {
    throw new Error('Incomplete cached theme path');
  }

  deletePath(node.map, path.slice(1));
  if (node.map.size === 0 && !node.value) current.delete(algorithm);
}

// Only complete paths with a usage counter belong in the eviction index.
function lastUsage(path: readonly MappingAlgorithm[]) {
  const entry = getEntry(path);
  if (!entry) {
    throw new Error('Missing theme for indexed algorithm chain');
  }

  return entry[1];
}

// Each read advances the counter, so the smallest value identifies the oldest theme.
function evictOldestTheme() {
  const oldest = keys.reduce((oldestKey, candidateKey) => {
    const candidateUsage = lastUsage(candidateKey);
    const oldestUsage = lastUsage(oldestKey);
    return candidateUsage < oldestUsage ? candidateKey : oldestKey;
  });
  keys = keys.filter(key => key.length !== oldest.length
    || key.some((algorithm, index) => algorithm !== oldest[index]));
  deletePath(cache, oldest);
}

/** Match the 25-entry theme cache in cssinjs 2.1.2. */
export function createDerivativeTheme(
  derivatives: MappingAlgorithm | readonly MappingAlgorithm[]
): DerivativeTheme | undefined {
  const algorithms = typeof derivatives === 'function' ? [derivatives] : derivatives;
  let entry = getEntry(algorithms);
  if (!entry) {
    const theme = new DerivativeTheme(algorithms);
    // Keep the eviction path stable if the caller mutates the original array.
    const path = algorithms.slice();
    if (!path.length) {
      return undefined;
    }
    if (keys.length + 1 > 25) {
      evictOldestTheme();
    }

    let current = cache;
    path.forEach((algorithm, index) => {
      let node = current.get(algorithm);
      if (!node) {
        node = {};
        current.set(algorithm, node);
      }

      if (index === path.length - 1) {
        // The prefix and the continuation of a single chain use a common node.
        node.value = [theme, callCount++];
        return;
      }
      current = node.map ??= new Map();
    });

    keys.push(path);
    entry = getEntry(path);
  }

  if (entry) entry[1] = callCount++;

  return entry?.[0];
}
