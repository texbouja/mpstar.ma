import katex from 'katex';
import 'katex/dist/katex.min.css';

const MATH_NODE_SELECTOR = '[data-type="inline-math"], [data-type="block-math"]';

export function renderMathInElement(root: ParentNode): void {
  const mathNodes = root.querySelectorAll<HTMLElement>(MATH_NODE_SELECTOR);

  for (const mathNode of mathNodes) {
    if (mathNode.dataset.mathRendered === 'true') continue;

    const latex = mathNode.getAttribute('data-latex');
    const mathType = mathNode.getAttribute('data-type');

    if (!latex || (mathType !== 'inline-math' && mathType !== 'block-math')) continue;

    katex.render(latex, mathNode, {
      displayMode: mathType === 'block-math',
      throwOnError: false
    });

    mathNode.dataset.mathRendered = 'true';
  }
}

/**
 * The same pass, applied to an HTML string instead of to live DOM.
 *
 * `SafeHtmlContent` emits its segments straight into `{@html}` and owns no
 * wrapping element, so there is no node to hand `renderMathInElement`. Adding
 * one is not free: `prose` styles the first and last child of the content
 * directly, and a wrapper — `display: contents` included — takes their place
 * and shifts the spacing. Typesetting inside a detached `<template>` and
 * re-serialising sidesteps that: nothing new reaches the markup.
 *
 * The `data-math-rendered` marker survives serialisation, so a second pass over
 * the same content skips these nodes instead of typesetting them twice —
 * `HTMLRender` still runs one of its own for the children it wraps that are not
 * `SafeHtmlContent`.
 *
 * Browser-only: it needs `document`.
 */
export function renderMathInHtml(html: string): string {
  const template = document.createElement('template');
  template.innerHTML = html;

  renderMathInElement(template.content);

  return template.innerHTML;
}
