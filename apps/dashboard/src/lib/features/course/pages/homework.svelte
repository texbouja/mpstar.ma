<script lang="ts">
  import { Button } from '@cio/ui/base/button';
  import { IconButton } from '@cio/ui/custom/icon-button';
  import { InputField } from '@cio/ui/custom/input-field';
  import { TextareaField } from '@cio/ui/custom/textarea-field';
  import * as Field from '@cio/ui/base/field';
  import * as Page from '@cio/ui/base/page';
  import ArrowLeftIcon from '@lucide/svelte/icons/arrow-left';
  import { t } from '$lib/utils/functions/translations';
  import { courseApi, homeworkApi, presignApi } from '$features/course/api';

  /**
   * A devoir libre, seen from both sides. It never shows a question: the
   * FILE_UPLOAD question that carries the upload is internal machinery, and the
   * screen speaks of a statement, a hand-in and a correction.
   *
   * What a learner sees before their copy is marked is *nothing* about marking —
   * no "awaiting correction", no badge. A hand-in that is never marked is a
   * normal terminal state (prd/espace-de-cours/README.md § Décision 1).
   */
  interface Props {
    courseId: string;
    exercise: {
      id: string;
      title: string;
      dueBy?: string | null;
      enforceDueBy?: boolean;
      statement?:
        | { type: 'file'; fileKey: string; fileName: string }
        | { type: 'markdown'; sourceMarkdown: string }
        | null;
      questions?: Array<{ id: number }>;
    };
    submissions: Array<{
      id: string;
      total?: number | null;
      feedback?: string | null;
      feedbackFile?: { fileKey: string; fileName: string } | null;
      createdAt?: string | null;
      submittedBy?: string | null;
    }>;
    mySubmissions: Array<{
      id: string;
      total?: number | null;
      feedback?: string | null;
      feedbackFile?: { fileKey: string; fileName: string } | null;
      createdAt?: string | null;
    }>;
    goBack: () => void;
  }

  let { courseId, exercise, submissions, mySubmissions, goBack }: Props = $props();

  const isTeacher = $derived(courseApi.viewer.canEdit);
  const mySubmission = $derived(mySubmissions[0] ?? null);
  const dueLabel = $derived(exercise.dueBy ? new Date(exercise.dueBy).toLocaleString() : '');
  const isClosed = $derived(
    !!exercise.enforceDueBy && !!exercise.dueBy && Date.now() > new Date(exercise.dueBy).getTime() && !mySubmission
  );

  let statementUrl = $state('');
  let grading = $state<Record<string, { total: string; feedback: string; fileName: string }>>({});

  async function openStatement() {
    if (!exercise.statement || exercise.statement.type !== 'file') return;

    const urls = await presignApi.getDocumentDownloadUrls([exercise.statement.fileKey]);
    statementUrl = urls[exercise.statement.fileKey] ?? '';
    if (statementUrl) window.open(statementUrl, '_blank');
  }

  async function downloadFile(fileKey: string) {
    const urls = await presignApi.getDocumentDownloadUrls([fileKey]);
    const url = urls[fileKey];
    if (url) window.open(url, '_blank');
  }

  function draftFor(submissionId: string, submission: Props['submissions'][number]) {
    if (!grading[submissionId]) {
      grading[submissionId] = {
        total: submission.total != null ? String(submission.total) : '',
        feedback: submission.feedback ?? '',
        fileName: submission.feedbackFile?.fileName ?? ''
      };
    }

    return grading[submissionId];
  }

  async function attachAnnotatedCopy(event: Event, submissionId: string) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    const uploaded = await homeworkApi.uploadDocument(file);
    if (!uploaded || uploaded.type !== 'file') return;

    grading[submissionId].fileName = uploaded.fileName;
    await homeworkApi.grade(courseId, exercise.id, submissionId, {
      feedbackFile: { fileKey: uploaded.fileKey, fileName: uploaded.fileName, mimeType: uploaded.mimeType }
    });
  }

  async function saveCorrection(submissionId: string) {
    const draft = grading[submissionId];
    const total = draft.total.trim() === '' ? null : Number(draft.total);

    await homeworkApi.grade(courseId, exercise.id, submissionId, {
      total,
      feedback: draft.feedback.trim() === '' ? null : draft.feedback
    });
  }
</script>

<Page.Header>
  <div class="flex items-center gap-2">
    <IconButton variant="secondary" onclick={goBack} label={$t('course.navItem.lessons.back')}>
      <ArrowLeftIcon class="h-4 w-4" />
    </IconButton>
    <Page.Title>{exercise.title}</Page.Title>
  </div>
</Page.Header>

<Page.Body>
  <section class="mb-6">
    <h2 class="mb-2 text-lg font-semibold">{$t('course.homework.statement')}</h2>

    {#if exercise.statement?.type === 'file'}
      <Button variant="secondary" onclick={openStatement}>{$t('course.homework.download_statement')}</Button>
    {:else if exercise.statement?.type === 'markdown'}
      <p class="whitespace-pre-wrap">{exercise.statement.sourceMarkdown}</p>
    {/if}

    {#if dueLabel}
      <p class="ui:text-muted-foreground mt-2 text-sm">{$t('course.homework.due_on', { date: dueLabel })}</p>
    {/if}
  </section>

  {#if isTeacher}
    <section>
      <h2 class="mb-2 text-lg font-semibold">{$t('course.homework.submissions')}</h2>

      {#each submissions as submission (submission.id)}
        {@const draft = draftFor(submission.id, submission)}
        <div class="mb-4 rounded border p-4">
          <p class="ui:text-muted-foreground mb-3 text-sm">
            {submission.createdAt
              ? $t('course.homework.handed_in_on', { date: new Date(submission.createdAt).toLocaleString() })
              : $t('course.homework.no_hand_in')}
          </p>

          <Field.Group>
            <InputField
              type="number"
              label={$t('course.homework.mark')}
              bind:value={draft.total}
              className="w-32"
              placeholder="/20"
            />
            <TextareaField label={$t('course.homework.appreciation')} bind:value={draft.feedback} className="w-full" />

            <Field.Field>
              <Field.Label>{$t('course.homework.upload_annotated_copy')}</Field.Label>
              <input type="file" onchange={(event) => attachAnnotatedCopy(event, submission.id)} />
              {#if draft.fileName}
                <Field.Description>{draft.fileName}</Field.Description>
              {/if}
            </Field.Field>
          </Field.Group>

          <Button class="mt-3" onclick={() => saveCorrection(submission.id)}>
            {$t('course.homework.save_correction')}
          </Button>
        </div>
      {/each}
    </section>
  {:else}
    <section>
      {#if isClosed}
        <p>{$t('course.homework.closed')}</p>
      {:else if !mySubmission}
        <p class="ui:text-muted-foreground">{$t('course.homework.hand_in')}</p>
      {/if}

      {#if mySubmission}
        <p>{$t('course.homework.handed_in_on', { date: new Date(mySubmission.createdAt ?? '').toLocaleString() })}</p>

        {#if mySubmission.total != null}
          <p class="mt-3 font-semibold">{$t('course.homework.mark')} : {mySubmission.total}/20</p>
        {/if}

        {#if mySubmission.feedback}
          <p class="mt-2 whitespace-pre-wrap">{mySubmission.feedback}</p>
        {/if}

        {#if mySubmission.feedbackFile}
          <Button class="mt-3" variant="secondary" onclick={() => downloadFile(mySubmission.feedbackFile!.fileKey)}>
            {$t('course.homework.download_annotated_copy')}
          </Button>
        {/if}
      {/if}
    </section>
  {/if}
</Page.Body>
