<script lang="ts">
  import { t } from '$lib/i18n';

  let { data } = $props();
</script>

<svelte:head><title>{t.home} · {t.siteName}</title></svelte:head>

<div class="page">
  {#if data.kind === 'teacher'}
    <div>
      <h1>{t.myClasses}</h1>
      <p class="lead">{t.teacherHomeLead}</p>
    </div>

    {#if data.classes.length === 0}
      <div class="panel empty">
        <strong>{t.noClasses}</strong>
        {t.noClassesHint}
      </div>
    {:else}
      <div class="cards">
        {#each data.classes as klass (klass.id)}
          <a class="card" href="/app/classes/{klass.id}">
            <h3>{klass.name}</h3>
            {#if klass.description}<p>{klass.description}</p>{/if}
            {#if klass.courses.length === 0}
              <p class="muted">{t.noCourses}</p>
            {:else}
              <div class="meta">
                {#each klass.courses as entry (entry.id)}
                  <span class="chip accent">{entry.course.title}</span>
                {/each}
              </div>
            {/if}
          </a>
        {/each}
      </div>
    {/if}
  {:else}
    <div>
      <h1>{t.myCourses}</h1>
      <p class="lead">{t.studentHomeLead}</p>
    </div>

    {#if data.courses.length === 0}
      <div class="panel empty">
        <strong>{t.noEnrolledCourses}</strong>
        {t.noEnrolledCoursesHint}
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
  {/if}
</div>
