// Re-export shim. Real implementation lives in src/infra/storage/cache.repo.
export {
  cacheKey,
  getCached,
  setCached,
  clearCached,
} from '../../infra/storage/cache.repo';
