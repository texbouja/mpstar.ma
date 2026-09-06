<script lang="ts">
  import { TimetablePage } from '$features/timetable/pages';
  import { canWriteTimetable } from '$lib/utils/store/org';
  import { profile } from '$lib/utils/store/user';
  import { t } from '$lib/utils/functions/translations';

  let { data } = $props();
</script>

<svelte:head>
  <title>{t.get('timetable.heading')} - MPStar</title>
</svelte:head>

<!-- Keyed on the organization: the week seeds a shared API store, so switching
     org must reseed it rather than keep the previous org's séances. -->
{#key data.orgSlug}
  <TimetablePage
    initialSeances={data.initialSeances}
    classes={data.classes}
    subjects={data.subjects}
    teachingTeam={data.teachingTeam}
    teacherClasses={data.teacherClasses}
    canWrite={$canWriteTimetable}
    viewerProfileId={$profile.id}
  />
{/key}
