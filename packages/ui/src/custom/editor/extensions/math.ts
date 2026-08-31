import { InputRule } from '@tiptap/core';
import { BlockMath, InlineMath } from '@tiptap/extension-mathematics';

/**
 * LaTeX delimiters, not the upstream defaults.
 *
 * `@tiptap/extension-mathematics` ships `$$…$$` for inline and `$$$…$$$` for
 * block, which inverts what anyone coming from LaTeX types. Authors here write
 * mathematics for a living, so the editor follows their muscle memory instead:
 * `$…$` inline, `$$…$$` block.
 *
 * The delimiters are not configurable upstream — only the KaTeX options and the
 * click handler are — so the rules are redefined on the same nodes. Extending
 * without renaming is the point: a renamed clone registers a second node type
 * competing for the same `parseHTML`, which is how inline math broke before.
 */

/** `$$…$$` filling its own text block. */
export const BLOCK_MATH_INPUT_REGEX = /^\$\$([^$\n]+)\$\$$/;

/**
 * `$…$` ending at the cursor.
 *
 * Guarded so prose about money does not turn into mathematics: the opening `$`
 * is neither escaped nor half of a `$$`, and neither end of the formula may be
 * whitespace. That is what keeps "it costs $5 and $10" ordinary text.
 */
export const INLINE_MATH_INPUT_REGEX = /(?<![\\$])\$([^\s$][^$\n]*[^\s$]|[^\s$])\$$/;

export const BlockMathLatex = BlockMath.extend({
  addInputRules() {
    return [
      new InputRule({
        find: BLOCK_MATH_INPUT_REGEX,
        handler: ({ state, range, match }) => {
          const latex = match[1];
          if (!latex) return;

          state.tr.replaceWith(range.from, range.to, this.type.create({ latex }));
        }
      })
    ];
  }
});

export const InlineMathLatex = InlineMath.extend({
  addInputRules() {
    return [
      new InputRule({
        find: INLINE_MATH_INPUT_REGEX,
        handler: ({ state, range, match }) => {
          const latex = match[1];
          if (!latex) return;

          state.tr.replaceWith(range.from, range.to, this.type.create({ latex }));
        }
      })
    ];
  }
});
