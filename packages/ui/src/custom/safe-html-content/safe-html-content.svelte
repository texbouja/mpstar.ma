<script lang="ts">
  import { splitHtmlAndSvg, type ContentSegment } from '../../tools/sanitize';

  type RenderMathInHtml = (html: string) => string;

  interface Props {
    content: string;
  }

  let { content }: Props = $props();

  const segments: ContentSegment[] = $derived(splitHtmlAndSvg(content));

  /**
   * Math is typeset here rather than by each caller, because this is the one
   * component every surface uses to display authored content. `HTMLRender` did
   * the job for the dashboard alone, so the public course site, the exercise
   * views and the community rendered the editor's math nodes as empty spans.
   *
   * KaTeX and its web fonts are ~1.2 MB, so `render-math` is fetched only once a
   * segment actually carries a math node — see `tools/index.ts` for why it is
   * kept out of the barrel. Content typeset server-side at ingest (exam papers,
   * imported markdown) is plain SVG by the time it is stored, matches nothing
   * here, and so still costs those pages no math library at all.
   */
  let renderMath = $state<RenderMathInHtml | null>(null);
  let mathRequested = false;

  const hasMathNode = $derived(
    segments.some(
      (segment) =>
        segment.type === 'html' && (segment.content.includes('inline-math') || segment.content.includes('block-math'))
    )
  );

  $effect(() => {
    if (!hasMathNode || mathRequested) return;

    mathRequested = true;

    void import('../../tools/render-math').then((module) => {
      renderMath = module.renderMathInHtml;
    });
  });

  function typeset(segment: ContentSegment): ContentSegment {
    if (segment.type !== 'html' || renderMath === null) return segment;

    return { type: 'html', content: renderMath(segment.content) };
  }

  const displayedSegments: ContentSegment[] = $derived(renderMath === null ? segments : segments.map(typeset));

  function svgDimensions(svg: string): { width: string; height: string } {
    const widthMatch = svg.match(/\bwidth\s*=\s*["'](\d+)/i);
    const heightMatch = svg.match(/\bheight\s*=\s*["'](\d+)/i);
    return {
      width: widthMatch ? `${widthMatch[1]}px` : '100%',
      height: heightMatch ? `${heightMatch[1]}px` : '150px'
    };
  }

  function svgSrcdoc(rawSvg: string): string {
    return `<!DOCTYPE html><html><head><style>body{margin:0;display:flex;justify-content:center}</style></head><body>${rawSvg}</body></html>`;
  }
</script>

{#key content}
  {#each displayedSegments as segment, i (i)}
    {#if segment.type === 'html'}
      {@html segment.content}
    {:else}
      {@const dims = svgDimensions(segment.content)}
      <iframe
        sandbox=""
        srcdoc={svgSrcdoc(segment.content)}
        title="Embedded diagram"
        style="border:none;overflow:hidden;width:{dims.width};height:{dims.height}"
      ></iframe>
    {/if}
  {/each}
{/key}
