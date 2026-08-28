<script lang="ts">
  import { Button } from '@cio/ui/base/button';
  import { Input } from '@cio/ui/base/input';
  import { Label } from '@cio/ui/base/label';
  import { t } from '$lib/i18n';

  let { data, form } = $props();

  const course = $derived(data.course);

  /**
   * The API returns the tree ready-made under `content`: each section carries its
   * own `items`, and `items` at the top level holds anything not filed under a
   * section. No reassembly needed — and no second call per section.
   */
  const sections = $derived(course.content?.sections ?? []);
  const orphanItems = $derived(course.content?.items ?? []);
  const itemCount = $derived(sections.reduce((total, section) => total + section.items.length, 0) + orphanItems.length);
</script>

<svelte:head><title>{course.title} · {t.siteName}</title></svelte:head>

<div class="page">
  <div>
    <a href="/app/cours">← {t.backToCourses}</a>
    <h1 style="margin-top:0.75rem">{course.title}</h1>
    {#if course.description}<p class="lead">{course.description}</p>{/if}
    {#if data.canEdit}
      <p class="course-links">
        <a href="/app/cours/{course.id}/copies">{t.grading} →</a>
        <a href="/app/cours/{course.id}/notes">{t.gradebook} →</a>
      </p>
    {/if}
    <div class="meta">
      <span class="chip">{sections.length} {sections.length > 1 ? t.sections : t.section}</span>
      <span class="chip">{itemCount} {itemCount > 1 ? t.lessons : t.lesson}</span>
    </div>
  </div>

  {#if data.progress}
    {@const p = data.progress}
    {@const done = p.lessonsCompleted + p.exercisesCompleted}
    {@const total = p.lessonsCount + p.exercisesCount}
    <div class="panel progress">
      <h2>{t.myProgress}</h2>
      <div class="bar"><span style="width: {total > 0 ? Math.round((done / total) * 100) : 0}%"></span></div>
      <p class="muted">
        {p.lessonsCompleted} / {p.lessonsCount}
        {t.lessons} · {p.exercisesCompleted} / {p.exercisesCount}
        {t.exercisesLabel}
      </p>
    </div>
  {/if}

  <div class="layout">
    <div class="stack">
      {#if data.canEdit}
        <form class="panel" method="POST" action="?/addSection">
          <h2>{t.newSection}</h2>
          {#if form?.sectionTitleMissing}<p class="error">{t.sectionTitleRequired}</p>
          {:else if form?.sectionFailed}<p class="error">{t.sectionFailed}</p>
          {:else if form?.sectionCreated}<p class="ok">{t.sectionCreated}</p>{/if}

          <div class="field">
            <Label for="title">{t.sectionTitle}</Label>
            <Input id="title" name="title" placeholder="Chapitre 1 — Réduction" required />
          </div>

          <Button type="submit">{t.addSection}</Button>
        </form>
      {/if}
    </div>

    <section class="stack">
      {#if sections.length === 0 && orphanItems.length === 0}
        <div class="panel empty">
          <strong>{t.emptyCourse}</strong>
          {data.canEdit ? t.emptyCourseHint : t.emptyCourseStudentHint}
        </div>
      {/if}

      {#each sections as section (section.id)}
        <article class="panel">
          <h2>{section.title}</h2>
          {#if form?.lessonFailed && form?.sectionId === section.id}
            <p class="error">{t.lessonFailed}</p>
          {:else if form?.lessonTitleMissing && form?.sectionId === section.id}
            <p class="error">{t.lessonTitleRequired}</p>
          {/if}

          {#if section.items.length === 0}
            <p class="muted">{t.noLessonYet}</p>
          {:else}
            <ul class="people">
              {#each section.items as item (item.id)}
                <li>
                  {#if item.type === 'exercise'}
                    <a href="/app/cours/{course.id}/exercices/{item.id}">{item.title}</a>
                    <span class="chip">{t.exercise}</span>
                  {:else}
                    <a href="/app/cours/{course.id}/lecons/{item.id}">{item.title}</a>
                  {/if}
                </li>
              {/each}
            </ul>
          {/if}

          {#if data.canEdit}
            <form method="POST" action="?/addLesson" class="inline-add">
              <input type="hidden" name="sectionId" value={section.id} />
              <Input name="title" placeholder={t.lessonTitlePlaceholder} required />
              <Button type="submit" variant="secondary">{t.addLesson}</Button>
            </form>

            <form method="POST" action="?/addExercise" class="inline-add">
              <input type="hidden" name="sectionId" value={section.id} />
              <Input name="title" placeholder={t.exerciseTitlePlaceholder} required />
              <Input name="dueBy" type="date" title={t.dueBy} />
              <Button type="submit" variant="secondary">{t.addExercise}</Button>
            </form>
          {/if}
        </article>
      {/each}

      {#if orphanItems.length > 0}
        <article class="panel">
          <h2>{t.unsorted}</h2>
          <ul class="people">
            {#each orphanItems as item (item.id)}
              <li><a href="/app/cours/{course.id}/lecons/{item.id}">{item.title}</a></li>
            {/each}
          </ul>
        </article>
      {/if}
    </section>
  </div>
</div>
