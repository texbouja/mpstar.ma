<script lang="ts">
  import { InputField } from '@cio/ui/custom/input-field';
  import { Checkbox } from '@cio/ui/base/checkbox';
  import { Label } from '@cio/ui/base/label';
  import * as Field from '@cio/ui/base/field';
  import { t } from '$lib/utils/functions/translations';
  import { courseApi, homeworkApi } from '$features/course/api';
  import { profile } from '$lib/utils/store/user';
  import type { StepperState, StepperActions, BaseStepperProps } from './types';
  import type { HomeworkStatementInput } from '$features/course/utils/types';
  import { HOMEWORK_STEPPER_DEFAULT_STATE, ADD_CONTENT_CREATE_HOMEWORK_KEY } from './constants';

  interface Props extends BaseStepperProps {
    stepperState: StepperState;
  }

  let {
    courseId,
    sectionId,
    order,
    canCreate,
    onCreated,
    stepperState = $bindable(HOMEWORK_STEPPER_DEFAULT_STATE)
  }: Props = $props();

  // A devoir libre asks for four things and not one more: a title, a statement,
  // a deadline, and whether that deadline closes. No question, ever.
  let title = $state('');
  let dueBy = $state('');
  let enforceDueBy = $state(false);
  let statement = $state<HomeworkStatementInput | null>(null);
  let statementName = $state('');
  let isSubmitting = $state(false);

  const canProceed = $derived(title.trim().length > 0 && canCreate);

  $effect(() => {
    const nextCanProceed = canProceed;
    const nextIsSubmitting = isSubmitting;
    const nextPrimaryActionLabel = $t(ADD_CONTENT_CREATE_HOMEWORK_KEY);
    if (
      stepperState.canProceed !== nextCanProceed ||
      stepperState.isSubmitting !== nextIsSubmitting ||
      stepperState.primaryActionLabel !== nextPrimaryActionLabel
    ) {
      stepperState = {
        ...HOMEWORK_STEPPER_DEFAULT_STATE,
        canProceed: nextCanProceed,
        isSubmitting: nextIsSubmitting,
        primaryActionLabel: nextPrimaryActionLabel
      };
    }
  });

  async function handleStatementFile(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    isSubmitting = true;
    try {
      const uploaded = await homeworkApi.uploadDocument(file);
      if (uploaded) {
        statement = uploaded;
        statementName = file.name;
      }
    } finally {
      isSubmitting = false;
    }
  }

  export const actions: StepperActions = {
    async next() {
      if (!canProceed || isSubmitting) return;

      isSubmitting = true;
      try {
        const created = await homeworkApi.create(courseId, {
          title: title.trim(),
          ...(dueBy ? { dueBy: new Date(dueBy).toISOString() } : {}),
          enforceDueBy,
          ...(statement ? { statement } : {}),
          ...(sectionId ? { sectionId } : {}),
          ...(order != null ? { order } : {})
        });

        if (created) {
          const profileId = $profile?.id;
          if (profileId) {
            await courseApi.refreshCourse(courseId, profileId);
          }
          onCreated(created);
        }
      } finally {
        isSubmitting = false;
      }
    },

    back() {},

    reset() {
      title = '';
      dueBy = '';
      enforceDueBy = false;
      statement = null;
      statementName = '';
      isSubmitting = false;
      stepperState = { ...HOMEWORK_STEPPER_DEFAULT_STATE };
    }
  };
</script>

<Field.Group>
  <InputField
    label={$t('course.navItem.lessons.add_homework.title')}
    bind:value={title}
    autoFocus={true}
    className="w-full"
    isRequired={true}
    placeholder={$t('course.navItem.lessons.add_homework.title_placeholder')}
  />

  <Field.Field>
    <Field.Label>{$t('course.navItem.lessons.add_homework.statement')}</Field.Label>
    <input type="file" accept=".pdf,.doc,.docx" onchange={handleStatementFile} />
    {#if statementName}
      <Field.Description>{statementName}</Field.Description>
    {/if}
  </Field.Field>

  <InputField
    type="datetime-local"
    label={$t('course.navItem.lessons.add_homework.due_by')}
    bind:value={dueBy}
    className="w-full"
  />

  <Field.Field orientation="horizontal">
    <Checkbox bind:checked={enforceDueBy} id="homework-enforce-due-by" />
    <Label for="homework-enforce-due-by">{$t('course.navItem.lessons.add_homework.enforce_due_by')}</Label>
  </Field.Field>
  <Field.Description>{$t('course.navItem.lessons.add_homework.enforce_due_by_hint')}</Field.Description>
</Field.Group>
