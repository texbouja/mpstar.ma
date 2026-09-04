<script lang="ts">
  import { ClassesPage } from '$features/cohort/pages';
  import { canAssignClassTeachers } from '$lib/utils/store/org';
  import { t } from '$lib/utils/functions/translations';

  let { data } = $props();
</script>

<svelte:head>
  <title>{t.get('scolarite.classes.heading')} - MPStar</title>
</svelte:head>

<!-- Keyed on the organization: the list seeds a shared API store, so switching
     org must reseed it rather than keep the previous org's classes. -->
{#key data.orgSlug}
  <ClassesPage initialClasses={data.initialClasses} subjects={data.subjects} canStaff={$canAssignClassTeachers} />
{/key}
