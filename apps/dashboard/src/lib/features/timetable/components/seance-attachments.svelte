<script lang="ts">
  /**
   * Ce qu'on dépose sur une séance : un sujet, un corrigé, un lien.
   *
   * **Le lien passe avant le fichier**, et ce n'est pas un hasard : c'est le cas
   * le plus fréquent — une vidéo, un sujet déjà en ligne — et il ne coûte aucun
   * stockage. Le téléversement est là pour ce qui n'existe nulle part ailleurs.
   *
   * L'avertissement sur le figement est **au-dessus** de la liste et non sous le
   * bouton : c'est une conséquence de l'acte, pas une note de bas de page.
   */
  import * as Field from '@cio/ui/base/field';
  import { Button } from '@cio/ui/base/button';
  import { IconButton } from '@cio/ui/custom/icon-button';
  import { Input } from '@cio/ui/base/input';
  import ExternalLinkIcon from '@lucide/svelte/icons/external-link';
  import PaperclipIcon from '@lucide/svelte/icons/paperclip';
  import PlusIcon from '@lucide/svelte/icons/plus';
  import Trash2Icon from '@lucide/svelte/icons/trash-2';

  import { presignApi } from '$features/course/api/presign.svelte';
  import { timetableApi } from '$features/timetable/api';
  import { snackbar } from '$features/ui/snackbar/store';
  import { t } from '$lib/utils/functions/translations';

  interface Props {
    seanceId: string;
    /** Faux tant que la séance n'est pas encore écrite : on n'attache pas à rien. */
    canAttach: boolean;
  }

  let { seanceId, canAttach }: Props = $props();

  const attachments = $derived(timetableApi.attachments);

  let linkTitle = $state('');
  let linkUrl = $state('');
  let isUploading = $state(false);
  let fileInput = $state<HTMLInputElement | undefined>();

  const canAddLink = $derived(linkTitle.trim().length > 0 && linkUrl.trim().length > 0);

  async function addLink() {
    if (!canAddLink) return;

    const added = await timetableApi.attach(seanceId, {
      kind: 'link',
      title: linkTitle.trim(),
      url: linkUrl.trim()
    });

    if (added) {
      linkTitle = '';
      linkUrl = '';
    }
  }

  /**
   * Téléverse puis attache.
   *
   * Le fichier part **directement au stockage** par URL présignée : l'API ne
   * voit passer ni les octets ni la mémoire qu'ils occuperaient. On n'écrit la
   * ligne qu'une fois le transfert réussi — l'inverse laisserait une pièce
   * jointe qui pointe vers un objet inexistant.
   */
  async function uploadFile(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];

    if (!file) return;

    isUploading = true;

    try {
      const presigned = await presignApi.getDocumentUploadUrl(file.name, file.type, file.size);

      if (!presigned) {
        snackbar.error('snackbar.timetable.attach_failed');
        return;
      }

      const response = await fetch(presigned.url, {
        method: 'PUT',
        body: file,
        headers: { 'Content-Type': file.type }
      });

      if (!response.ok) {
        snackbar.error('snackbar.timetable.attach_failed');
        return;
      }

      await timetableApi.attach(seanceId, {
        kind: 'file',
        title: file.name,
        url: presigned.fileKey,
        byteSize: file.size,
        mimeType: file.type
      });
    } catch (error) {
      console.error('uploading an attachment', error);
      snackbar.error('snackbar.timetable.attach_failed');
    } finally {
      isUploading = false;
      if (fileInput) fileInput.value = '';
    }
  }
</script>

<Field.Field>
  <Field.Label>{$t('timetable.attachments.heading')}</Field.Label>

  {#if canAttach}
    <Field.Description>{$t('timetable.attachments.pins_notice')}</Field.Description>
  {/if}

  {#if attachments.length > 0}
    <ul class="space-y-1">
      {#each attachments as attachment (attachment.id)}
        <li class="flex items-center justify-between gap-2 rounded-md border px-2 py-1">
          <span class="flex min-w-0 items-center gap-2">
            {#if attachment.kind === 'link'}
              <ExternalLinkIcon size={14} class="shrink-0" />
            {:else}
              <PaperclipIcon size={14} class="shrink-0" />
            {/if}
            <span class="truncate text-sm">{attachment.title}</span>
          </span>
          {#if canAttach}
            <IconButton
              tooltip={$t('timetable.attachments.remove')}
              size="icon-xs"
              onclick={() => timetableApi.detach(seanceId, attachment.id)}
            >
              <Trash2Icon size={14} class="text-red-500" />
            </IconButton>
          {/if}
        </li>
      {/each}
    </ul>
  {:else}
    <Field.Description>{$t('timetable.attachments.empty')}</Field.Description>
  {/if}

  {#if canAttach}
    <div class="grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)_auto]">
      <Input bind:value={linkTitle} placeholder={$t('timetable.attachments.title_placeholder')} />
      <Input bind:value={linkUrl} placeholder={$t('timetable.attachments.url_placeholder')} />
      <IconButton
        tooltip={$t('timetable.attachments.add_link')}
        size="icon-sm"
        onclick={addLink}
        disabled={!canAddLink}
      >
        <PlusIcon size={14} />
      </IconButton>
    </div>

    <div class="flex items-center gap-2">
      <input
        bind:this={fileInput}
        type="file"
        class="hidden"
        onchange={uploadFile}
        aria-label={$t('timetable.attachments.upload')}
      />
      <Button variant="secondary" size="sm" loading={isUploading} onclick={() => fileInput?.click()}>
        {$t('timetable.attachments.upload')}
      </Button>
    </div>
  {/if}
</Field.Field>
