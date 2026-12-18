/**
 * A minimal `Result` type.
 *
 * Parsing happens at the input boundary (content frontmatter, the browser
 * clock). Functions that can fail return a `Result` carrying a typed error
 * instead of throwing or returning a sentinel, so callers must decide what a
 * failure means in their context: the build fails loudly on bad content,
 * while browser code keeps the build-time fallback.
 */
export type Result<T, E> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: E };

export function ok<T>(value: T): Result<T, never> {
  return { ok: true, value };
}

export function err<E>(error: E): Result<never, E> {
  return { ok: false, error };
}

/**
 * Unwraps a `Result` at build time. Astro renders pages at build time, so an
 * error here aborts the build with a readable message, which is exactly the
 * behavior we want for malformed content: never publish a page with a wrong
 * date on it.
 */
export function unwrapAtBuild<T, E>(result: Result<T, E>, context: string): T {
  if (result.ok) return result.value;
  throw new Error(`${context}: ${JSON.stringify(result.error)}`);
}
