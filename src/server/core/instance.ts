import { createCore } from './game';
import { createRedisStore } from './redis-store';

/** The single game backend used by every route. */
export const game = createCore(createRedisStore());
