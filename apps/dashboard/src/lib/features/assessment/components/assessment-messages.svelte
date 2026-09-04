<script lang="ts">
  import { Button } from '@cio/ui/base/button';
  import { Textarea } from '@cio/ui/base/textarea';

  import { untrack } from 'svelte';

  import { assessmentApi } from '$features/assessment/api';
  import type { AssessmentMessage } from '$features/assessment/utils/types';
  import { t } from '$lib/utils/functions/translations';

  interface Props {
    assessmentId: string;
    initialMessages: AssessmentMessage[];
    /** The reader's own profile, so his messages — and only his — carry a delete. */
    viewerProfileId: string;
  }

  let { assessmentId, initialMessages, viewerProfileId }: Props = $props();

  const messages = $derived(assessmentApi.messages);

  let draft = $state('');

  // Seeding, not syncing: the page is keyed on the assessment.
  untrack(() => {
    assessmentApi.messages = initialMessages;
  });

  const canSend = $derived(draft.trim().length > 0);

  async function send() {
    if (!canSend) return;

    const posted = await assessmentApi.postMessage(assessmentId, draft.trim());
    if (posted) {
      draft = '';
    }
  }

  async function remove(messageId: string) {
    await assessmentApi.deleteMessage(assessmentId, messageId);
  }

  /** The day, not the instant: a rectification is answered in a day, not in a minute. */
  function formatDate(value: string): string {
    return new Date(value).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
  }
</script>

<!-- The thread carried by the paper. A teacher reads the marks of his classes
     and writes none: seeing an error, he says so here and the scolarité acts. -->
<section class="space-y-3">
  <div>
    <h2 class="text-sm font-semibold">{$t('scolarite.messages.heading')}</h2>
    <p class="ui:text-muted-foreground text-sm">{$t('scolarite.messages.description')}</p>
  </div>

  {#if messages.length === 0}
    <p class="ui:text-muted-foreground text-sm">{$t('scolarite.messages.empty')}</p>
  {:else}
    <ul class="divide-y rounded-md border">
      {#each messages as message (message.id)}
        <li class="space-y-1 p-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <p class="text-sm font-medium">{message.authorName}</p>
            <div class="flex items-center gap-3">
              <span class="ui:text-muted-foreground text-xs">{formatDate(message.createdAt)}</span>
              {#if message.authorProfileId === viewerProfileId}
                <Button
                  variant="secondary"
                  size="sm"
                  loading={assessmentApi.isLoading}
                  onclick={() => remove(message.id)}
                >
                  {$t('scolarite.messages.delete')}
                </Button>
              {/if}
            </div>
          </div>
          <p class="text-sm whitespace-pre-wrap">{message.content}</p>
        </li>
      {/each}
    </ul>
  {/if}

  <div class="space-y-2">
    <Textarea bind:value={draft} rows={3} placeholder={$t('scolarite.messages.placeholder')} />
    <div class="flex justify-end">
      <Button disabled={!canSend} loading={assessmentApi.isLoading} onclick={send}>
        {$t('scolarite.messages.send')}
      </Button>
    </div>
  </div>
</section>
