import { describe, expect, it } from 'vitest';

import { renderAcademicMarkdown } from '@api/services/render/academic-markdown';

/**
 * Guards the ingest pipeline end to end: TeX → SVG → markdown → sanitize.
 *
 * The sanitize step is the one worth pinning. `createSanitizeHtmlConfig` sets
 * `ALLOW_DATA_ATTR: false`, and MathJax leans on `data-mjx-*`; if DOMPurify ever
 * starts dropping the `<svg>` itself, every formula in the library silently
 * becomes blank and nothing else would catch it.
 */

const MATH = {
  packages: ['physics', 'mathtools'],
  preamble: String.raw`\newcommand{\norme}[2][]{\left\lVert #2 \right\rVert_{#1}}`
};

describe('renderAcademicMarkdown', () => {
  it('renders markdown structure', async () => {
    const { html } = await renderAcademicMarkdown('## Partie I\n\nSoit une fonction.', MATH);

    expect(html).toContain('<h2>');
    expect(html).toContain('Partie I');
  });

  it('survives sanitization with glyphs actually drawn', async () => {
    const { html, mathErrors } = await renderAcademicMarkdown('Soit $x^2 + 1$ une expression.', MATH);

    expect(mathErrors).toEqual([]);
    expect(html).toContain('<svg');

    // Asserting `<svg>` alone is not enough — that is only the wrapper. MathJax's
    // cached font modes put glyphs in <defs> and reference them with <use>, which
    // DOMPurify removes; the SVG then survives while every formula renders blank.
    // Inline <path> outside any <defs> is what proves something is painted.
    expect(html).not.toContain('<defs');
    expect(html).not.toContain('<use');
    expect(html).toContain('<path');
  });

  it('renders display math as a block', async () => {
    const { html } = await renderAcademicMarkdown('$$\\int_0^1 f(x)\\,dx$$', MATH);

    expect(html).toContain('math-block');
    expect(html).toContain('<svg');
  });

  it('applies preamble macros with optional arguments', async () => {
    const { html, mathErrors } = await renderAcademicMarkdown(String.raw`Norme : $\norme[2]{x}$.`, MATH);

    expect(mathErrors).toEqual([]);
    expect(html).toContain('<svg');
  });

  it('renders physics and mathtools constructs', async () => {
    const { mathErrors } = await renderAcademicMarkdown(
      String.raw`$$\dv{f}{x}$$ et $$\begin{dcases} x = 1 \\ y = 0 \end{dcases}$$`,
      MATH
    );

    expect(mathErrors).toEqual([]);
  });

  it('reports unparsable TeX instead of failing the whole import', async () => {
    const { html, mathErrors } = await renderAcademicMarkdown('Cassé : $\\thisMacroDoesNotExist{x}$.', MATH);

    expect(mathErrors).toHaveLength(1);
    // The rest of the document still renders — one bad formula must not lose a paper.
    expect(html).toContain('Cassé');

    // The reader must not meet MathJax's own diagnostic. A failed formula falls
    // back to the author's LaTeX; the error goes to `mathErrors`, not the page.
    expect(html).not.toContain('Undefined control sequence');
    expect(html).toContain('math-unrendered');
    expect(html).toContain('thisMacroDoesNotExist');
  });

  it('strips script tags that survived the bundle', async () => {
    const { html } = await renderAcademicMarkdown('Texte\n\n<script>alert(1)</script>\n', MATH);

    expect(html).not.toContain('<script');
    expect(html).toContain('Texte');
  });
});
