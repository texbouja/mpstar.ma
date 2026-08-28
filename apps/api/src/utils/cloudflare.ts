import { CLOUDFLARE } from '@api/constants';

export type ScreenshotViewport = {
  width: number;
  height: number;
  deviceScaleFactor?: number;
};

/**
 * Browser Rendering is optional: MPStar ships without Cloudflare credentials, so
 * callers must fail loudly rather than hand back a rendered-looking buffer.
 *
 * Without this guard an unconfigured install posts to `/accounts/undefined/...`
 * with `Bearer undefined`, Cloudflare answers a JSON error, `arrayBuffer()`
 * resolves happily, and that error text gets returned — and cached — as if it
 * were a PNG or PDF.
 */
function assertRenderingConfigured(): void {
  const { ACCOUNT_ID, RENDERING_API_KEY } = CLOUDFLARE.CONFIGS;

  if (!ACCOUNT_ID || !RENDERING_API_KEY) {
    throw new Error(
      'Cloudflare Browser Rendering is not configured (CLOUDFLARE_ACCOUNT_ID / CLOUDFLARE_RENDERING_API_KEY).'
    );
  }
}

/** Rejects non-2xx replies so a failed render never masquerades as a document. */
async function assertRenderingResponseOk(response: Response, kind: 'PDF' | 'PNG'): Promise<void> {
  if (response.ok) return;

  const detail = await response.text().catch(() => '');
  throw new Error(`Cloudflare Browser Rendering ${kind} request failed (${response.status}): ${detail.slice(0, 300)}`);
}

export const getCloudflarePdfBuffer = async (html: string, styles?: string) => {
  console.log('Generating PDF with Cloudflare API...');
  try {
    assertRenderingConfigured();

    const pdfResponse = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${CLOUDFLARE.CONFIGS.ACCOUNT_ID}/browser-rendering/pdf`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${CLOUDFLARE.CONFIGS.RENDERING_API_KEY}`
        },
        body: JSON.stringify({
          html: html,
          addStyleTag: [{ content: `${styles}` }]
        })
      }
    );

    console.log('PDF response status:', pdfResponse.status);
    await assertRenderingResponseOk(pdfResponse, 'PDF');

    const arrayBuffer = await pdfResponse.arrayBuffer();
    return Buffer.from(arrayBuffer);
  } catch (error) {
    console.error('Error generating PDF:', error);
    throw new Error(error instanceof Error ? error.message : 'Failed to generate PDF');
  }
};

/**
 * Renders HTML to a PNG via Cloudflare Browser Rendering's `/screenshot` endpoint.
 * Defaults to 1100x780 for certificate canvases; pass a custom viewport for other assets.
 */
export const getCloudflarePngBuffer = async (
  html: string,
  styles?: string,
  viewport: ScreenshotViewport = { width: 1100, height: 780, deviceScaleFactor: 2 }
) => {
  console.log('Generating PNG with Cloudflare API...');
  try {
    assertRenderingConfigured();

    const response = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${CLOUDFLARE.CONFIGS.ACCOUNT_ID}/browser-rendering/screenshot`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${CLOUDFLARE.CONFIGS.RENDERING_API_KEY}`
        },
        body: JSON.stringify({
          html,
          addStyleTag: styles ? [{ content: styles }] : undefined,
          viewport: {
            width: viewport.width,
            height: viewport.height,
            deviceScaleFactor: viewport.deviceScaleFactor ?? 2
          },
          screenshotOptions: { type: 'png', omitBackground: false, fullPage: false }
        })
      }
    );

    console.log('PNG response status:', response.status);
    await assertRenderingResponseOk(response, 'PNG');

    const arrayBuffer = await response.arrayBuffer();

    return Buffer.from(arrayBuffer);
  } catch (error) {
    console.error('Error generating PNG:', error);
    throw new Error(error instanceof Error ? error.message : 'Failed to generate PNG');
  }
};
