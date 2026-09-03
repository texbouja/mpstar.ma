import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

/**
 * Reads the course route files and checks every mount against the class it was
 * given in `prd/espace-de-cours/plan-execution.md` § Annexe A.
 *
 * Fifteen write routes once sat behind a member guard, so any enrolled learner
 * could delete a lesson through the API. Fixing those fifteen protects fifteen
 * routes; this test protects the ones that do not exist yet — a new write route
 * mounted on a member guard fails the build until someone classifies it.
 *
 * It is deliberately syntactic: it reads files, it does not analyse types.
 */
const ROUTES_DIR = join(__dirname, '..', 'routes', 'course');

/** Guards that let any course member through — never valid for a write. */
const MEMBER_GUARDS = ['courseMemberMiddleware', 'courseMemberOrAutomationKeyMiddleware'];

/**
 * Mounts that write with a member guard on purpose: what a learner produces
 * themselves. The service binds each row to its author.
 */
const OWN_PRODUCTION = new Set([
  'lesson.ts POST /:lessonId/comment',
  'lesson.ts PUT /:lessonId/completion',
  'lesson.ts PUT /:lessonId/watch-progress',
  'lesson.ts POST /download/pdf',
  'newsfeed.ts PUT /:feedId/react',
  'newsfeed.ts POST /:feedId/comment',
  'exercise.ts POST /:exerciseId/submission',
  'exercise.ts POST /:exerciseId/question/:questionId/video-recording/upload/init',
  'exercise.ts POST /:exerciseId/question/:questionId/video-recording/upload/complete',
  'course.ts POST /:courseId/download/certificate',
  'course.ts POST /:courseId/download/certificate/png',
  'course.ts POST /:courseId/download/content',
  'course.ts POST /:courseId/enroll',
  'section.ts POST /promote-ungrouped'
]);

/**
 * Routes that carry no course guard on purpose, because they serve the public
 * landing page of a course. Both are documented as such in the source. Listing
 * them here keeps the fact visible: a *new* guardless route fails the test.
 */
const PUBLIC_ROUTES = new Set(['course.ts GET /slug/:slug', 'payment-request.ts POST /']);

type Mount = { file: string; method: string; path: string; guards: string[]; label: string };

function readMounts(file: string): Mount[] {
  const source = readFileSync(join(ROUTES_DIR, file), 'utf8');
  const lines = source.split('\n');
  const mounts: Mount[] = [];

  for (let i = 0; i < lines.length; i++) {
    const start = lines[i].match(/^\s*\.(get|post|put|patch|delete)\(\s*(?:'([^']*)')?/);
    if (!start) continue;

    const method = start[1].toUpperCase();
    const path = start[2] ?? (lines[i + 1] ?? '').trim().match(/^'([^']*)'/)?.[1] ?? '?';

    // The guards of a mount are the identifiers between its path and its handler.
    const guards: string[] = [];
    for (let j = i; j < Math.min(i + 12, lines.length); j++) {
      const line = lines[j];
      if (j > i && /^\s*\.(get|post|put|patch|delete)\(/.test(line)) break;
      for (const name of line.matchAll(/([a-zA-Z][\w]*Middleware)/g)) guards.push(name[1]);
      for (const gate of line.matchAll(/courseGate\(COURSE_GATE\.([A-Z]+)\)/g)) guards.push(`GATE_${gate[1]}`);
      // A one-line mount carries its handler too: collect first, then stop.
      if (/async \(c\)/.test(line)) break;
    }

    mounts.push({ file, method, path, guards, label: `${file} ${method} ${path}` });
  }

  return mounts;
}

const MOUNTS = readdirSync(ROUTES_DIR)
  .filter((file) => file.endsWith('.ts') && file !== 'index.ts')
  .flatMap(readMounts);

describe('les gardes des routes de cours', () => {
  it('lit bien les fichiers de routes', () => {
    expect(MOUNTS.length).toBeGreaterThan(60);
  });

  it('aucune ecriture de cours ne repose sur une garde de simple membre', () => {
    const coupables = MOUNTS.filter((mount) => {
      if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(mount.method)) return false;
      if (OWN_PRODUCTION.has(mount.label)) return false;

      return mount.guards.some((guard) => MEMBER_GUARDS.includes(guard));
    });

    // Le message nomme la route : une route neuve doit etre classee, pas contournee.
    expect(
      coupables.map((mount) => mount.label),
      'classez cette route dans prd/espace-de-cours/plan-execution.md § Annexe A, puis montez courseGate(COURSE_GATE.WRITE) ou ajoutez-la aux productions propres'
    ).toEqual([]);
  });

  it('chaque montage porte au moins une garde', () => {
    const sansGarde = MOUNTS.filter((mount) => mount.guards.length === 0 && !PUBLIC_ROUTES.has(mount.label)).map(
      (mount) => mount.label
    );

    expect(sansGarde).toEqual([]);
  });

  it('les deux listes d’exception ne contiennent que des routes existantes', () => {
    const labels = new Set(MOUNTS.map((mount) => mount.label));
    const fantomes = [...OWN_PRODUCTION, ...PUBLIC_ROUTES].filter((label) => !labels.has(label));

    expect(fantomes).toEqual([]);
  });
});
