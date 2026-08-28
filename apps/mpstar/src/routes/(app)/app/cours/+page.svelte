<script lang="ts">
  import { t } from '$lib/i18n';

  let { data } = $props();
</script>

<svelte:head><title>{t.courses} · {t.siteName}</title></svelte:head>

<div class="page">
  <div>
    <h1>{data.canCreate ? t.courses : t.myCourses}</h1>
  </div>

  {#if data.courses.length === 0}
    <div class="panel empty">
      <strong>{data.canCreate ? t.noCourseYet : t.noEnrolledCourses}</strong>
      {data.canCreate ? t.noCourseYetHint : t.noEnrolledCoursesHint}
    </div>
  {:else}
    <div class="cards">
      {#each data.courses as course (course.id)}
        <a class="card" href="/app/cours/{course.id}">
          <h3>{course.title}</h3>
          {#if course.description}<p>{course.description}</p>{/if}
        </a>
      {/each}
    </div>
  {/if}
</div>
