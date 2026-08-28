<script lang="ts">
  import { Button } from '@cio/ui/base/button';
  import { Input } from '@cio/ui/base/input';
  import { Label } from '@cio/ui/base/label';
  import { Textarea } from '@cio/ui/base/textarea';
  import { t } from '$lib/i18n';

  let { data, form } = $props();

  /** Renders one answer whatever its question type stored. */
  function answerText(answer: { answerData?: Record<string, unknown> | null }): string {
    const data = answer.answerData;
    if (!data) return '';

    const value = data.text ?? data.value ?? data.answer;

    return value === undefined || value === null ? '' : String(value);
  }
</script>

<svelte:head><title>{t.grading} · {t.siteName}</title></svelte:head>

<div class="page">
  <div>
    <a href="/app/cours/{data.courseId}">← {t.backToCourse}</a>
    <h1 style="margin-top:0.75rem">{t.grading}</h1>
    <p class="lead">{t.gradingLead}</p>
  </div>

  {#if data.submissions.length === 0}
    <div class="panel empty">
      <strong>{t.noSubmission}</strong>
      {t.noSubmissionHint}
    </div>
  {:else}
    <div class="stack">
      {#each data.submissions as submission (submission.id)}
        <form class="panel" method="POST" action="?/grade">
          <input type="hidden" name="submissionId" value={submission.id} />

          <h2>{submission.student?.fullname ?? submission.student?.email ?? t.unknownStudent}</h2>

          {#if form?.gradeFailed && form?.submissionId === submission.id}
            <p class="error">{t.gradeFailed}</p>
          {:else if form?.graded && form?.submissionId === submission.id}
            <p class="ok">{t.graded}</p>
          {/if}

          {#each submission.questionAnswers ?? [] as answer (answer.questionId)}
            {@const question = (submission.questions ?? []).find((q) => q.id === answer.questionId)}
            <div class="answer">
              <p class="question">{question?.title ?? ''}</p>
              <!-- Answers are stored as typed JSON in `answerData`, not as a flat
                   array: TEXTAREA carries `text`, NUMERIC a `value`, and so on. -->
              <p class="given">{answerText(answer) || t.noAnswer}</p>
              <div class="field">
                <Label for="a_{answer.questionId}_{submission.id}">
                  {t.points} / {question?.points ?? 1}
                </Label>
                <Input
                  id="a_{answer.questionId}_{submission.id}"
                  name="a_{answer.questionId}"
                  type="number"
                  min="0"
                  max={question?.points ?? 1}
                  value={submission.questionAnswerByPoint?.[String(answer.questionId)] ?? 0}
                />
              </div>
            </div>
          {/each}

          <div class="field">
            <Label for="feedback_{submission.id}">{t.feedback}</Label>
            <Textarea id="feedback_{submission.id}" name="feedback" rows={2} />
          </div>

          <Button type="submit">{t.saveGrade}</Button>
        </form>
      {/each}
    </div>
  {/if}
</div>
