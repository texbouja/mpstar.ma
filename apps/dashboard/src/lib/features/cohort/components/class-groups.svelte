<script lang="ts">
  /**
   * Le découpage d'une classe : groupes de TP, trinômes de colle.
   *
   * **Une subdivision, pas une appartenance.** On ne recrute pas ici : la liste
   * proposée est celle des élèves de la classe, et rien d'autre. Quitter un
   * groupe ne fait pas quitter la classe, et supprimer un groupe ne supprime
   * aucune séance — celles qui le visaient redeviennent des séances de classe
   * entière.
   */
  import * as Dialog from '@cio/ui/base/dialog';
  import * as Table from '@cio/ui/base/table';
  import { Badge } from '@cio/ui/base/badge';
  import { Button } from '@cio/ui/base/button';
  import { Checkbox } from '@cio/ui/base/checkbox';
  import { Input } from '@cio/ui/base/input';
  import { SvelteSet } from 'svelte/reactivity';

  import { timetableApi } from '$features/timetable/api';
  import { t } from '$lib/utils/functions/translations';
  import type { ClassGroupItem } from '$features/timetable/utils/types';

  interface Student {
    profileId: string;
    name: string;
    email?: string | null;
  }

  interface Props {
    cohortId: string;
    students: Student[];
    /** Faux pour un professeur : il lit le découpage, il ne le refait pas. */
    canEdit: boolean;
  }

  let { cohortId, students, canEdit }: Props = $props();

  /** Les deux natures, dans l'ordre où l'on y pense. */
  const KINDS = ['TP', 'COLLE'] as const;

  const groups = $derived(timetableApi.groups.filter((group) => group.cohortId === cohortId));

  let newNames = $state<Record<string, string>>({ TP: '', COLLE: '' });
  let composing = $state<ClassGroupItem | null>(null);
  const selected = new SvelteSet<string>();

  function groupsOf(kind: string) {
    return groups.filter((group) => group.kind === kind);
  }

  async function addGroup(kind: string) {
    const name = newNames[kind].trim();
    if (!name) return;

    const created = await timetableApi.createGroup({
      cohortId,
      kind: kind as 'TP' | 'COLLE',
      name,
      position: groupsOf(kind).length
    });

    if (created) newNames[kind] = '';
  }

  /**
   * Ouvre la composition.
   *
   * La sélection se remplit à l'ouverture depuis ce que le serveur répond, et
   * jamais par un effet accroché à `composing` : l'effet réécrirait les cases à
   * chaque clic.
   */
  async function openCompose(group: ClassGroupItem) {
    composing = group;
    selected.clear();

    await timetableApi.listGroupMembers(group.id);

    for (const member of timetableApi.groupMembers) selected.add(member.profileId);
  }

  function toggle(profileId: string, checked: boolean) {
    if (checked) selected.add(profileId);
    else selected.delete(profileId);
  }

  async function saveComposition() {
    if (!composing) return;

    const saved = await timetableApi.setGroupMembers(composing.id, [...selected]);

    if (saved) composing = null;
  }

  function handleComposeOpenChange(open: boolean) {
    if (!open) composing = null;
  }
</script>

<section class="space-y-4">
  <div>
    <h3 class="text-sm font-semibold">{$t('scolarite.groups.heading')}</h3>
    <p class="ui:text-muted-foreground text-sm">{$t('scolarite.groups.description')}</p>
  </div>

  <div class="grid gap-4 lg:grid-cols-2">
    {#each KINDS as kind (kind)}
      <div class="space-y-3 rounded-md border p-4">
        <h4 class="text-sm font-medium">{$t(`scolarite.groups.kind.${kind}`)}</h4>

        {#if groupsOf(kind).length === 0}
          <p class="ui:text-muted-foreground text-sm">{$t('scolarite.groups.empty')}</p>
        {:else}
          <Table.Root>
            <Table.Body>
              {#each groupsOf(kind) as group (group.id)}
                <Table.Row>
                  <Table.Cell class="font-medium">{group.name}</Table.Cell>
                  <Table.Cell class="text-right">
                    <Badge variant="secondary">
                      {$t('scolarite.groups.member_count', { count: group.memberCount })}
                    </Badge>
                  </Table.Cell>
                  {#if canEdit}
                    <Table.Cell class="text-right">
                      <Button variant="secondary" size="sm" onclick={() => openCompose(group)}>
                        {$t('scolarite.groups.actions.compose')}
                      </Button>
                    </Table.Cell>
                    <Table.Cell class="text-right">
                      <Button
                        variant="secondary"
                        size="sm"
                        class="text-red-500 hover:text-red-700"
                        onclick={() => timetableApi.removeGroup(group.id)}
                      >
                        {$t('scolarite.groups.actions.remove')}
                      </Button>
                    </Table.Cell>
                  {/if}
                </Table.Row>
              {/each}
            </Table.Body>
          </Table.Root>
        {/if}

        {#if canEdit}
          <div class="flex items-center gap-2">
            <Input
              bind:value={newNames[kind]}
              placeholder={$t(`scolarite.groups.placeholder.${kind}`)}
              class="min-w-0"
            />
            <Button variant="secondary" size="sm" onclick={() => addGroup(kind)}>
              {$t('scolarite.groups.actions.add')}
            </Button>
          </div>
        {/if}
      </div>
    {/each}
  </div>

  <p class="ui:text-muted-foreground text-sm">{$t('scolarite.groups.removal_notice')}</p>
</section>

<Dialog.Root open={composing !== null} onOpenChange={handleComposeOpenChange}>
  <Dialog.Content class="ui:max-w-xl">
    <Dialog.Header>
      <Dialog.Title>{composing?.name ?? ''}</Dialog.Title>
      <Dialog.Description>{$t('scolarite.groups.compose_description')}</Dialog.Description>
    </Dialog.Header>

    {#if students.length === 0}
      <p class="ui:text-muted-foreground text-sm">{$t('scolarite.groups.no_student')}</p>
    {:else}
      <div class="max-h-80 space-y-2 overflow-y-auto">
        {#each students as student (student.profileId)}
          <label class="flex items-center gap-2 text-sm">
            <Checkbox
              checked={selected.has(student.profileId)}
              onCheckedChange={(checked) => toggle(student.profileId, checked === true)}
            />
            {student.name}
          </label>
        {/each}
      </div>
    {/if}

    <Dialog.Footer>
      <Button variant="secondary" onclick={() => (composing = null)}>{$t('scolarite.actions.cancel')}</Button>
      <Button onclick={saveComposition} loading={timetableApi.isLoading}>{$t('scolarite.actions.save')}</Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>
