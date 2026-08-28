import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

/**
 * Deliberately does NOT re-export `./render-math`.
 *
 * Every component in `base/` imports `cn` from this barrel — 200-odd of them. A
 * `export * from './render-math'` here therefore put KaTeX and its ~1.2 MB of
 * web fonts into any bundle that used a single Button, editor or not.
 *
 * `renderMathInElement` is imported from `@cio/ui/tools/render-math` by the one
 * component that renders math.
 */

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type WithoutChild<T> = T extends { child?: any } ? Omit<T, 'child'> : T;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type WithoutChildren<T> = T extends { children?: any } ? Omit<T, 'children'> : T;
export type WithoutChildrenOrChild<T> = WithoutChildren<WithoutChild<T>>;
export type WithElementRef<T, U extends HTMLElement = HTMLElement> = T & { ref?: U | null };
// HMR trigger
