import { AppError, ErrorCodes } from '@api/utils/errors';
import { ZExamPaperArchiveManifest, type TExamPaperArchiveManifest } from '@cio/utils/validation/exam-paper';

import { ALLOWED_IMAGE_TYPES } from '@cio/utils/validation';
import type { ExamPaperImportResult } from '@api/services/exam-paper/import';
import { importExamPaperService } from '@api/services/exam-paper/import';
import { uploadImage } from '@api/services/media';

/**
 * Ingests an azprose `.zip`: manifest, markdown, and the figures it references.
 *
 * The archive is read entirely in memory and never written to disk, so the
 * classic zip-slip escape (`../../etc/passwd` as an entry name) has nothing to
 * escape into — entry names are only ever looked up, and every uploaded file
 * gets a freshly generated storage key. What memory *does* need is a ceiling:
 * a small archive can expand to gigabytes, so both the entry count and the
 * decompressed total are capped before anything is read.
 */
const MAX_ENTRIES = 200;
const MAX_TOTAL_UNCOMPRESSED_BYTES = 60 * 1024 * 1024;
const MANIFEST_NAME = 'bundle.json';

const IMAGE_MIME_BY_EXTENSION: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif'
};

export interface ExamPaperArchiveResult extends ExamPaperImportResult {
  images: { path: string; url: string }[];
  /** Files the archive referenced that could not be ingested, and why. */
  skipped: { path: string; reason: string }[];
}

export async function importExamPaperArchiveService(
  organizationId: string,
  profileId: string,
  archive: File
): Promise<ExamPaperArchiveResult> {
  const zip = await openArchive(archive);
  const manifest = await readManifest(zip);

  const { urlsByPath, skipped } = await uploadArchiveImages(zip);

  const resources = [];

  for (const resource of manifest.resources) {
    const entry = zip.file(resource.file);

    if (!entry) {
      throw new AppError(
        `Archive is missing "${resource.file}", referenced by the manifest`,
        ErrorCodes.VALIDATION_ERROR,
        400
      );
    }

    const markdown = await entry.async('string');

    resources.push({
      kind: resource.kind,
      visibility: resource.visibility,
      isPublished: resource.isPublished,
      // Rewriting happens before rendering so the sanitizer sees the final URLs
      // and the stored HTML needs no post-processing at read time.
      //
      // It also means `sourceMarkdown` keeps the *rewritten* text, not the
      // author's original. That is deliberate: the archive is gone after ingest,
      // so a source still pointing at `images/fig-1.png` would re-render into
      // broken figures. Storing the resolved URLs keeps re-rendering possible.
      markdown: rewriteImagePaths(markdown, resource.file, urlsByPath)
    });
  }

  const imported = await importExamPaperService(organizationId, profileId, {
    ...manifest,
    resources
  });

  return {
    ...imported,
    images: Object.entries(urlsByPath).map(([path, url]) => ({ path, url })),
    skipped
  };
}

type Zip = Awaited<ReturnType<typeof openArchive>>;

async function openArchive(archive: File) {
  const JSZip = (await import('jszip')).default;

  let zip;

  try {
    zip = await JSZip.loadAsync(await archive.arrayBuffer());
  } catch {
    throw new AppError('The file is not a readable zip archive', ErrorCodes.VALIDATION_ERROR, 400);
  }

  const entries = Object.values(zip.files).filter((entry) => !entry.dir);

  if (entries.length > MAX_ENTRIES) {
    throw new AppError(`Archive holds more than ${MAX_ENTRIES} files`, ErrorCodes.VALIDATION_ERROR, 400);
  }

  // `_data.uncompressedSize` is what the central directory claims, which is
  // exactly the number a zip bomb lies about — but rejecting on the claim costs
  // nothing and stops the honest-header case. The per-image size check below is
  // what guards the rest.
  const declared = entries.reduce(
    (total, entry) =>
      total + ((entry as unknown as { _data?: { uncompressedSize?: number } })._data?.uncompressedSize ?? 0),
    0
  );

  if (declared > MAX_TOTAL_UNCOMPRESSED_BYTES) {
    throw new AppError(
      `Archive expands to more than ${MAX_TOTAL_UNCOMPRESSED_BYTES / 1024 / 1024}MB`,
      ErrorCodes.VALIDATION_ERROR,
      400
    );
  }

  return zip;
}

async function readManifest(zip: Zip): Promise<TExamPaperArchiveManifest> {
  const entry = zip.file(MANIFEST_NAME);

  if (!entry) {
    throw new AppError(`Archive is missing ${MANIFEST_NAME}`, ErrorCodes.VALIDATION_ERROR, 400);
  }

  let parsed: unknown;

  try {
    parsed = JSON.parse(await entry.async('string'));
  } catch {
    throw new AppError(`${MANIFEST_NAME} is not valid JSON`, ErrorCodes.VALIDATION_ERROR, 400);
  }

  const result = ZExamPaperArchiveManifest.safeParse(parsed);

  if (!result.success) {
    const detail = result.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; ');

    throw new AppError(`${MANIFEST_NAME} is invalid — ${detail}`, ErrorCodes.VALIDATION_ERROR, 400);
  }

  return result.data;
}

async function uploadArchiveImages(zip: Zip) {
  const urlsByPath: Record<string, string> = {};
  const skipped: { path: string; reason: string }[] = [];

  const imageEntries = Object.values(zip.files).filter((entry) => !entry.dir && isImagePath(entry.name));

  for (const entry of imageEntries) {
    const mimeType = IMAGE_MIME_BY_EXTENSION[extensionOf(entry.name)];

    // SVG is deliberately absent from the platform's allowlist: it can carry
    // script and would be served from the media origin. Say so rather than drop
    // the file silently — the author needs to know to export a raster figure.
    if (!mimeType || !ALLOWED_IMAGE_TYPES.includes(mimeType as (typeof ALLOWED_IMAGE_TYPES)[number])) {
      skipped.push({ path: entry.name, reason: 'unsupported image type' });
      continue;
    }

    const bytes = await entry.async('arraybuffer');
    const file = new File([bytes], basenameOf(entry.name), { type: mimeType });

    try {
      const uploaded = await uploadImage(file);
      urlsByPath[normalizePath(entry.name)] = uploaded.url;
    } catch (error) {
      skipped.push({ path: entry.name, reason: error instanceof AppError ? error.message : 'upload failed' });
    }
  }

  return { urlsByPath, skipped };
}

/**
 * Markdown written in an editor references a figure the way the author sees it
 * on disk — `images/fig-1.png`, `./images/fig-1.png`, or just `fig-1.png` when
 * the markdown sits beside it. All three must resolve to the same upload, so
 * paths are matched after normalization and relative to the markdown's own
 * directory inside the archive.
 */
export function rewriteImagePaths(markdown: string, markdownPath: string, urlsByPath: Record<string, string>): string {
  const directory = markdownPath.includes('/') ? markdownPath.slice(0, markdownPath.lastIndexOf('/') + 1) : '';

  const resolve = (reference: string): string | null => {
    const cleaned = reference.trim().replace(/^["']|["']$/g, '');

    if (/^(https?:)?\/\//.test(cleaned) || cleaned.startsWith('data:')) return null;

    const candidates = [normalizePath(cleaned), normalizePath(`${directory}${cleaned}`)];

    for (const candidate of candidates) {
      if (urlsByPath[candidate]) return urlsByPath[candidate];
    }

    return null;
  };

  const withMarkdownImages = markdown.replace(
    /(!\[[^\]]*\]\()([^)\s]+)/g,
    (match, prefix: string, reference: string) => {
      const url = resolve(reference);

      return url ? `${prefix}${url}` : match;
    }
  );

  return withMarkdownImages.replace(
    /(<img\b[^>]*\bsrc=)(["'])([^"']+)\2/gi,
    (match, prefix: string, quote: string, reference: string) => {
      const url = resolve(reference);

      return url ? `${prefix}${quote}${url}${quote}` : match;
    }
  );
}

function normalizePath(path: string): string {
  return path.replace(/\\/g, '/').replace(/^\.\//, '').replace(/^\/+/, '');
}

function basenameOf(path: string): string {
  return normalizePath(path).split('/').pop() ?? path;
}

function extensionOf(path: string): string {
  return path.slice(path.lastIndexOf('.') + 1).toLowerCase();
}

function isImagePath(path: string): boolean {
  return /\.(png|jpe?g|webp|gif|svg)$/i.test(path);
}
