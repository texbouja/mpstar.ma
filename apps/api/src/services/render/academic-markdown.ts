import { marked } from 'marked';

import { sanitizeHtml } from '@cio/core/utils/sanitize-html';

/**
 * Renders azprose markdown into stored HTML.
 *
 * This is the single ingestion pipeline for content written outside the app —
 * exam papers and lesson resources both come through here. It sits under
 * `services/render/` rather than inside either domain precisely because it
 * belongs to neither: it knows about TeX and markdown, not about what the
 * document is for.
 *
 * Math is typeset **here, once, at ingest** rather than in the reader's browser.
 * Three consequences, all deliberate:
 *
 *  - The public page ships no math library at all — it is plain HTML, fast and
 *    indexable, which matters for a public prépa site.
 *  - MathJax's TeX coverage applies where it is needed without displacing the
 *    KaTeX that TipTap is hard-wired to. The two engines never meet in a browser.
 *  - The author's `preamble` and `packages` travel with the bundle, so the page
 *    reproduces their editor exactly. Keep `sourceMarkdown` alongside the output
 *    and the whole library can be re-rendered when the engine or theme changes.
 */

export interface MathConfig {
  /** TeX extensions the author enabled in azprose, e.g. `physics`, `mathtools`. */
  packages: string[];
  /** Raw LaTeX macro definitions from the author's editor preamble. */
  preamble: string;
}

export interface RenderResult {
  html: string;
  /** Expressions MathJax refused, so an import can report them instead of failing silently. */
  mathErrors: string[];
}

/** Only extensions this deployment actually ships; anything else is ignored rather than trusted. */
const SUPPORTED_TEX_PACKAGES = new Set(['physics', 'mathtools', 'empheq', 'mhchem']);

const INLINE_MATH = /\$([^$\n]+?)\$/g;
const BLOCK_MATH = /\$\$([\s\S]+?)\$\$/g;

/**
 * MathJax's Node entry is CommonJS and its `init` is one-shot per configuration,
 * so instances are cached per package set. `preamble` is *not* part of the key —
 * it is re-applied per render, since two papers may share packages but not macros.
 */
const instanceCache = new Map<string, Promise<MathJaxInstance>>();

interface MathJaxInstance {
  tex2svg: (tex: string, options: { display: boolean }) => unknown;
  startup: { adaptor: { outerHTML: (node: unknown) => string } };
}

async function getMathJax(packages: string[]): Promise<MathJaxInstance> {
  const enabled = packages.filter((name) => SUPPORTED_TEX_PACKAGES.has(name)).sort();
  const key = enabled.join(',');

  const cached = instanceCache.get(key);
  if (cached) return cached;

  const pending = (async () => {
    const { createRequire } = await import('node:module');
    const require = createRequire(import.meta.url);
    const MathJax = require('mathjax');

    return (await MathJax.init({
      loader: {
        load: ['input/tex', 'output/svg', ...enabled.map((name) => `[tex]/${name}`)]
      },
      tex: {
        // `noundefined` ships by default and silently paints an unknown macro as
        // red text. That is right for a live editor and wrong for an import: a
        // missing macro means the author's preamble did not travel with the
        // bundle, and the operator must hear about it. Dropping it turns the
        // same case into a reportable error.
        packages: { '[+]': enabled, '[-]': ['noundefined'] }
      },
      // `none` draws every glyph as an inline <path>. The other modes emit a
      // <defs> block referenced by <use>, and DOMPurify strips <use> outright —
      // a long-standing XSS vector — which leaves the <defs> orphaned and every
      // formula rendered as an empty box. Inlining costs repeated path data but
      // is the only mode that survives sanitization without weakening it.
      svg: { fontCache: 'none' },
      startup: { typeset: false }
    })) as MathJaxInstance;
  })();

  instanceCache.set(key, pending);

  return pending;
}

function typeset(instance: MathJaxInstance, tex: string, display: boolean): { svg: string; failed: boolean } {
  const node = instance.tex2svg(tex, { display });
  const svg = instance.startup.adaptor.outerHTML(node);

  return { svg, failed: svg.includes('data-mjx-error') || svg.includes('merror') };
}

/**
 * Replaces `$…$` and `$$…$$` with rendered SVG before markdown parsing, so the
 * markdown parser never sees TeX and cannot mangle characters like `_` or `*`
 * inside a formula.
 */
async function renderMath(markdown: string, math: MathConfig): Promise<RenderResult> {
  const instance = await getMathJax(math.packages);
  const mathErrors: string[] = [];

  if (math.preamble.trim()) {
    // Compiling the preamble registers its macros on the instance for the
    // expressions that follow. Its own output is discarded.
    typeset(instance, math.preamble, true);
  }

  const replace = (source: string, pattern: RegExp, display: boolean) =>
    source.replace(pattern, (_match, tex: string) => {
      const expression = tex.trim();
      const { svg, failed } = typeset(instance, expression, display);

      if (failed) {
        mathErrors.push(expression);

        // MathJax paints its own diagnostic — "Undefined control sequence \foo",
        // in English — inside the SVG. Readers would meet a compiler message in
        // the middle of a lesson. Emit the author's LaTeX as plain text instead:
        // it still carries the intent, and the failure is reported to whoever
        // can fix it rather than displayed to whoever cannot.
        const escaped = expression.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

        return `<code class="math-unrendered">${escaped}</code>`;
      }

      return display ? `<div class="math-block">${svg}</div>` : `<span class="math-inline">${svg}</span>`;
    });

  // Block first: `$$…$$` would otherwise be eaten as two adjacent inline spans.
  const withBlocks = replace(markdown, BLOCK_MATH, true);
  const html = replace(withBlocks, INLINE_MATH, false);

  return { html, mathErrors };
}

/**
 * Full ingest render: math → markdown → sanitize.
 *
 * Sanitizing last is what makes the result safe to store: whatever the bundle
 * contained, only markup that survives DOMPurify reaches the database.
 */
export async function renderAcademicMarkdown(markdown: string, math: MathConfig): Promise<RenderResult> {
  const { html: withMath, mathErrors } = await renderMath(markdown, math);
  const parsed = await marked.parse(withMath, { async: true });

  return { html: sanitizeHtml(parsed), mathErrors };
}
