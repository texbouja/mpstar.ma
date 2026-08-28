<script lang="ts">
  import { Button } from '@cio/ui/base/button';
  import { Input } from '@cio/ui/base/input';
  import { Label } from '@cio/ui/base/label';
  import { Textarea } from '@cio/ui/base/textarea';
  import { formatDueDate, t } from '$lib/i18n';

  let { data, form } = $props();

  const exercise = $derived(data.exercise);
  const questions = $derived(exercise.questions ?? []);
  const hasSubmitted = $derived((data.submissions ?? []).length > 0);
</script>

<svelte:head><title>{exercise.title} · {t.siteName}</title></svelte:head>

<div class="page">
  <div>
    <a href="/app/cours/{data.courseId}">← {t.backToCourse}</a>
    <h1 style="margin-top:0.75rem">{exercise.title}</h1>
    <div class="meta">
      <span class="chip">{t.exercise}</span>
      {#if exercise.dueBy}<span class="chip accent">{t.dueBy} {formatDueDate(exercise.dueBy)}</span>{/if}
      <span class="chip">{questions.length} {questions.length > 1 ? t.questions : t.question}</span>
    </div>
    {#if exercise.description}<p class="lead">{exercise.description}</p>{/if}
  </div>

  <div class="layout">
    <div class="stack">
      {#if data.canEdit}
        <form class="panel" method="POST" action="?/addQuestion">
          <h2>{t.newQuestion}</h2>
          {#if form?.questionMissing}<p class="error">{t.questionRequired}</p>
          {:else if form?.questionFailed}<p class="error">{t.questionFailed}</p>
          {:else if form?.questionAdded}<p class="ok">{t.questionAdded}</p>{/if}

          <div class="field">
            <Label for="question">{t.questionLabel}</Label>
            <Input id="question" name="question" required />
          </div>

          <div class="field">
            <Label for="questionTypeId">{t.questionType}</Label>
            <select id="questionTypeId" name="questionTypeId">
              <option value="3">{t.typeParagraph}</option>
              <option value="6">{t.typeNumeric}</option>
            </select>
          </div>

          <div class="field">
            <Label for="points">{t.points}</Label>
            <Input id="points" name="points" type="number" min="1" value="1" />
          </div>

          <Button type="submit">{t.addQuestion}</Button>
        </form>
      {/if}
    </div>

    <section class="stack">
      {#if questions.length === 0}
        <div class="panel empty">
          <strong>{t.noQuestion}</strong>
          {data.canEdit ? t.noQuestionHint : t.noQuestionStudentHint}
        </div>
      {:else if data.canEdit}
        {#each questions as item, index (item.id)}
          <article class="panel">
            <h2>{index + 1}. {item.title}</h2>
            <div class="meta"><span class="chip">{item.points ?? 1} {t.pointsShort}</span></div>
          </article>
        {/each}
      {:else if hasSubmitted}
        <div class="panel empty">
          <strong>{t.alreadySubmitted}</strong>
          {t.alreadySubmittedHint}
        </div>
      {:else}
        <form method="POST" action="?/submit" class="stack">
          {#if form?.submitFailed}<p class="error">{t.submitFailed}</p>
          {:else if form?.submitted}<p class="ok">{t.submitted}</p>{/if}

          {#each questions as item, index (item.id)}
            <article class="panel">
              <h2>{index + 1}. {item.title}</h2>
              <div class="meta"><span class="chip">{item.points ?? 1} {t.pointsShort}</span></div>

              <div class="field">
                <Label for="q_{item.id}">{t.yourAnswer}</Label>
                <Textarea id="q_{item.id}" name="q_{item.id}" rows={4} />
              </div>
            </article>
          {/each}

          <div class="btn-row"><Button type="submit">{t.submitWork}</Button></div>
        </form>
      {/if}
    </section>
  </div>
</div>
