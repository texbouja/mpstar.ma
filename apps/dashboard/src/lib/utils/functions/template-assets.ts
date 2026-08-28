import { env } from '$env/dynamic/public';

/**
 * Base URL for the bundled preview thumbnails used by the landing-page theme
 * gallery and the widget layout picker.
 *
 * MPStar hosts no asset CDN of its own, so this is **empty by default** and
 * nothing is fetched from a third party. Point `PUBLIC_TEMPLATE_ASSETS_BASE_URL`
 * at your own bucket to show the previews; both call sites already degrade to a
 * placeholder when an image fails to load or the URL is blank.
 */
export function getTemplateAssetsBaseUrl(): string {
  return env.PUBLIC_TEMPLATE_ASSETS_BASE_URL?.trim().replace(/\/$/, '') || '';
}

/** Absolute URL for one template asset, or `''` when no base URL is configured. */
export function templateAssetUrl(path: string): string {
  const baseUrl = getTemplateAssetsBaseUrl();
  if (!baseUrl) return '';

  return `${baseUrl}/${path.replace(/^\//, '')}`;
}
