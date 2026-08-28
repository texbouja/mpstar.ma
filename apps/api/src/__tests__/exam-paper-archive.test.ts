import { describe, expect, it } from 'vitest';

import { rewriteImagePaths } from '@api/services/exam-paper/archive';

/**
 * Figure paths are the part of an archive import that fails silently: a missed
 * rewrite leaves a `src="images/fig.png"` that resolves against the *page's*
 * origin, so the paper renders and only the figure is missing — no error
 * anywhere. These cases pin the three forms an author actually writes.
 */
const URLS = {
  'images/fig-1.png': 'https://cdn.example.org/media/abc-fig-1.png',
  'chapitre/images/fig-2.png': 'https://cdn.example.org/media/def-fig-2.png'
};

describe('rewriteImagePaths', () => {
  it('rewrites a markdown image reference', () => {
    const out = rewriteImagePaths('![Schéma](images/fig-1.png)', 'enonce.md', URLS);

    expect(out).toBe('![Schéma](https://cdn.example.org/media/abc-fig-1.png)');
  });

  it('rewrites a `./` prefixed reference', () => {
    const out = rewriteImagePaths('![S](./images/fig-1.png)', 'enonce.md', URLS);

    expect(out).toContain('abc-fig-1.png');
    expect(out).not.toContain('./images');
  });

  it('rewrites a raw <img> tag', () => {
    const out = rewriteImagePaths('<img src="images/fig-1.png" alt="S">', 'enonce.md', URLS);

    expect(out).toBe('<img src="https://cdn.example.org/media/abc-fig-1.png" alt="S">');
  });

  it('resolves a path relative to the markdown file’s own folder', () => {
    // `chapitre/enonce.md` writing `images/fig-2.png` means `chapitre/images/…`.
    const out = rewriteImagePaths('![S](images/fig-2.png)', 'chapitre/enonce.md', URLS);

    expect(out).toContain('def-fig-2.png');
  });

  it('leaves absolute and data URLs alone', () => {
    const source = '![a](https://other.example/x.png) ![b](data:image/png;base64,AAA)';

    expect(rewriteImagePaths(source, 'enonce.md', URLS)).toBe(source);
  });

  it('leaves an unknown path untouched rather than emitting a broken URL', () => {
    const source = '![S](images/absente.png)';

    expect(rewriteImagePaths(source, 'enonce.md', URLS)).toBe(source);
  });
});
