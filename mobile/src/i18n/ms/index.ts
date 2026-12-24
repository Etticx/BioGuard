import type { Dictionary } from '../translate';
import { common } from './common';
import { grounds } from './grounds';
import { ecology } from './ecology';
import { server } from './server';

/** Malay text for every English string on the phone screens. */
export const ms: Dictionary = { ...server, ...ecology, ...grounds, ...common };
