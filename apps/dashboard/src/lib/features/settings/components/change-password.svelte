<script lang="ts">
  /**
   * Changer son propre mot de passe.
   *
   * La plateforme n'en offrait aucun moyen : un compte ouvert par
   * l'administrateur gardait indéfiniment le mot de passe qu'on lui avait remis.
   *
   * L'ancien mot de passe est demandé, et ce n'est pas une formalité : sans lui,
   * un écran laissé ouvert dans une salle des professeurs suffirait à prendre un
   * compte. Les autres sessions tombent au passage — si le mot de passe a été
   * changé parce qu'il avait fuité, laisser vivre la session de celui qui l'avait
   * ne réparerait rien.
   */
  import * as Field from '@cio/ui/base/field';
  import { Button } from '@cio/ui/base/button';
  import { Input } from '@cio/ui/base/input';

  import { authClient } from '$lib/utils/services/auth/client';
  import { snackbar } from '$features/ui/snackbar/store';
  import { t } from '$lib/utils/functions/translations';

  /** Huit caractères : le minimum que better-auth accepte, dit à l'écran plutôt que découvert au refus. */
  const MIN_LENGTH = 8;

  const fields = $state({ current: '', next: '', confirm: '' });
  let isSaving = $state(false);
  let error = $state('');

  const canSave = $derived(
    fields.current.length > 0 && fields.next.length >= MIN_LENGTH && fields.next === fields.confirm
  );

  async function submit() {
    if (!canSave) return;

    isSaving = true;
    error = '';

    try {
      const result = await authClient.changePassword({
        currentPassword: fields.current,
        newPassword: fields.next,
        revokeOtherSessions: true
      });

      if (result.error) {
        error = result.error.message ?? t.get('settings.password.failed');
        return;
      }

      fields.current = '';
      fields.next = '';
      fields.confirm = '';
      snackbar.success('settings.password.changed');
    } catch (thrown) {
      console.error('changing password', thrown);
      error = t.get('settings.password.failed');
    } finally {
      isSaving = false;
    }
  }
</script>

<Field.Set>
  <Field.Legend>{$t('settings.password.heading')}</Field.Legend>
  <Field.Description class="mb-5">{$t('settings.password.description')}</Field.Description>

  <Field.Group>
    <Field.Field>
      <Field.Label for="current-password">{$t('settings.password.current')}</Field.Label>
      <Input id="current-password" type="password" autocomplete="current-password" bind:value={fields.current} />
    </Field.Field>

    <Field.Field>
      <Field.Label for="new-password">{$t('settings.password.next')}</Field.Label>
      <Input id="new-password" type="password" autocomplete="new-password" bind:value={fields.next} />
      <Field.Description>{$t('settings.password.length', { count: MIN_LENGTH })}</Field.Description>
    </Field.Field>

    <Field.Field>
      <Field.Label for="confirm-password">{$t('settings.password.confirm')}</Field.Label>
      <Input id="confirm-password" type="password" autocomplete="new-password" bind:value={fields.confirm} />
      {#if fields.confirm.length > 0 && fields.confirm !== fields.next}
        <Field.Error>{$t('settings.password.mismatch')}</Field.Error>
      {/if}
    </Field.Field>

    {#if error}
      <Field.Error>{error}</Field.Error>
    {/if}

    <div class="flex justify-end">
      <Button onclick={submit} loading={isSaving} disabled={!canSave || isSaving}>
        {$t('settings.password.submit')}
      </Button>
    </div>
  </Field.Group>
</Field.Set>
