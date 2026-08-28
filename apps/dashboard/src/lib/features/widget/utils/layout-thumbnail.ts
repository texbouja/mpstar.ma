import type { TWidgetLayoutType } from '@cio/utils/validation/widget';

import { templateAssetUrl } from '$lib/utils/functions/template-assets';

/**
 * Preview thumbnails come from the operator's own asset host. Returns `''` when
 * `PUBLIC_TEMPLATE_ASSETS_BASE_URL` is unset, and the thumbnail component falls
 * back to its placeholder.
 */
export function widgetLayoutThumbnailSrc(layoutType: TWidgetLayoutType): string {
  return templateAssetUrl(`templates/widget-layouts/${layoutType}.png`);
}
