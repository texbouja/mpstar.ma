<script lang="ts">
  import { goto } from '$app/navigation';
  import { ROUTE } from '$lib/utils/constants/routes';
  import { AuthUI } from '$features/ui';
  import { EmailSentIcon } from '$features/ui/icons';
  import { forgotApi } from '$features/auth/api/forgot.svelte';
  import { t } from '$lib/utils/functions/translations';
  import type { TForgotPasswordForm } from '$features/auth/utils/types';
  import * as Field from '@cio/ui/base/field';
  import { Input } from '@cio/ui/base/input';
  import { Button } from '@cio/ui/base/button';
  import * as Card from '@cio/ui/base/card';

  let fields: TForgotPasswordForm = $state({ email: '', contactEmail: '' });
</script>

<svelte:head>
  <title>Forgot Password - MPStar</title>
</svelte:head>

<AuthUI handleSubmit={() => forgotApi.submit(fields)} showOnlyContent={true} showLogo={!forgotApi.success}>
  {#if forgotApi.success}
    <div class="ui:flex ui:flex-col ui:items-center ui:justify-center ui:gap-4">
      <EmailSentIcon />
      <Card.Title class="ui:text-xl">Email Sent!</Card.Title>
      <p class="ui:text-center ui:text-sm ui:text-muted-foreground">
        {$t('auth.forgot.sent', { email: fields.contactEmail })}
      </p>
    </div>

    <div class="ui:mt-6 ui:flex ui:w-full ui:items-center ui:justify-end">
      <Button type="button" class="ui:w-full" onclick={() => goto(ROUTE.LOGIN)}>Okay</Button>
    </div>
  {:else}
    <div class="ui:flex ui:flex-col ui:gap-6">
      <div>
        <Card.Title class="ui:text-xl">{$t('auth.forgot.heading')}</Card.Title>
        <Card.Description class="ui:mt-2">{$t('auth.forgot.description')}</Card.Description>
      </div>
      <Field.Field>
        <Field.Label for="email">{$t('auth.forgot.login')}</Field.Label>
        <Field.Content>
          <Input
            id="email"
            type="email"
            bind:value={fields.email}
            placeholder="vous@mpstar.ma"
            disabled={forgotApi.isLoading}
            autofocus
            aria-invalid={forgotApi.errors.email ? 'true' : undefined}
          />
          {#if forgotApi.errors.email}
            <Field.Error>{forgotApi.errors.email}</Field.Error>
          {/if}
        </Field.Content>
      </Field.Field>

      <!--
        La seconde adresse n'est pas une commodité : elle dit **où** envoyer, et
        la connaître est ce qui distingue l'intéressé d'un passant. Sans elle,
        la liste des professeurs — publique dans un lycée — suffirait à faire
        pleuvoir des courriels sur trente-trois boîtes personnelles.
      -->
      <Field.Field>
        <Field.Label for="contact-email">{$t('auth.forgot.contact')}</Field.Label>
        <Field.Content>
          <Input
            id="contact-email"
            type="email"
            bind:value={fields.contactEmail}
            placeholder="vous@exemple.com"
            disabled={forgotApi.isLoading}
            aria-invalid={forgotApi.errors.contactEmail ? 'true' : undefined}
          />
          {#if forgotApi.errors.contactEmail}
            <Field.Error>{forgotApi.errors.contactEmail}</Field.Error>
          {/if}
          <Field.Description>{$t('auth.forgot.no_contact')}</Field.Description>
        </Field.Content>
      </Field.Field>

      <div class="ui:flex ui:w-full ui:flex-col ui:gap-2">
        <Button type="submit" disabled={forgotApi.isLoading} loading={forgotApi.isLoading} class="ui:w-full">
          {$t('auth.forgot.submit')}
        </Button>
        <Button type="button" variant="ghost" class="ui:w-full" onclick={() => goto(ROUTE.LOGIN)}
          >{$t('auth.forgot.cancel')}</Button
        >
      </div>
    </div>
  {/if}
</AuthUI>
