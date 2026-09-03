<script lang="ts">
  import { Badge } from '@cio/ui/base/badge';
  import { Button } from '@cio/ui/base/button';
  import * as Dialog from '@cio/ui/base/dialog';
  import { Input } from '@cio/ui/base/input';
  import * as Page from '@cio/ui/base/page';
  import * as Table from '@cio/ui/base/table';
  import { Empty } from '@cio/ui/custom/empty';
  import GraduationCapIcon from '@lucide/svelte/icons/graduation-cap';
  import { untrack } from 'svelte';

  import { getFiliereForNiveau } from '@cio/utils/constants';
  import { classApi } from '$features/cohort/api';
  import type { ClassItem } from '$features/cohort/utils/types';
  import { orgApi } from '$features/org/api/org.svelte';
  import type { OrganizationAudienceMember } from '$features/org/utils/types';
  import { currentOrg } from '$lib/utils/store/org';
  import { t } from '$lib/utils/functions/translations';

  interface Props {
    initialClasses: ClassItem[];
  }

  let { initialClasses }: Props = $props();

  const classes = $derived(classApi.classes);
  const opened = $derived(classApi.opened);

  let isPickerOpen = $state(false);
  let pickerSearch = $state('');
  let isPickerLoading = $state(false);

  // Seeding, not syncing: the route keys this component on the organization.
  untrack(() => {
    classApi.classes = initialClasses;
    classApi.opened = null;
  });

  const seatedProfileIds = $derived(new Set((opened?.students ?? []).map((student) => student.profileId)));

  /**
   * The audience rows a class can actually seat: someone invited but never
   * signed in has no profile yet, so nothing could point at them.
   */
  const pickerResults = $derived(orgApi.audience.filter((member) => Boolean(member.profileId)));

  /** A PCSI class has no filière, and the screen shows that as a normal state. */
  function filiereLabel(niveau: string): string {
    return getFiliereForNiveau(niveau) ?? '—';
  }

  async function openClass(cohortId: string) {
    await classApi.open(cohortId);
  }

  function closeClass() {
    classApi.opened = null;
  }

  async function runPickerSearch() {
    isPickerLoading = true;
    await orgApi.getOrgAudience($currentOrg.id, { search: pickerSearch.trim() || undefined, limit: 50 });
    isPickerLoading = false;
  }

  async function openPicker() {
    isPickerOpen = true;
    await runPickerSearch();
  }

  function handlePickerOpenChange(isOpen: boolean) {
    isPickerOpen = isOpen;

    if (!isOpen) {
      pickerSearch = '';
    }
  }

  async function seatStudent(member: OrganizationAudienceMember) {
    if (!opened || !member.profileId) return;

    await classApi.addStudents(opened.id, [member.profileId]);
  }

  async function removeStudent(profileId: string) {
    if (!opened) return;

    await classApi.removeStudent(opened.id, profileId);
  }
</script>

<Page.Root class="w-full">
  <Page.Header>
    <Page.HeaderContent>
      <Page.Title>{$t('scolarite.classes.heading')}</Page.Title>
      <Page.Subtitle>{$t('scolarite.classes.subtitle')}</Page.Subtitle>
    </Page.HeaderContent>
  </Page.Header>

  <Page.Body>
    {#snippet child()}
      <div class="space-y-6">
        {#if classes.length === 0}
          <!-- Not an error state: a cohort becomes a class the day someone gives
               it a niveau, and nothing here invents one. -->
          <Empty
            title={$t('scolarite.classes.empty.title')}
            description={$t('scolarite.classes.empty.description')}
            icon={GraduationCapIcon}
            variant="page"
          />
        {:else}
          <div class="overflow-x-auto rounded-md border">
            <Table.Root>
              <Table.Header>
                <Table.Row>
                  <Table.Head>{$t('scolarite.classes.table.name')}</Table.Head>
                  <Table.Head>{$t('scolarite.classes.table.niveau')}</Table.Head>
                  <Table.Head>{$t('scolarite.classes.table.filiere')}</Table.Head>
                  <Table.Head class="text-right">{$t('scolarite.classes.table.students')}</Table.Head>
                  <Table.Head class="w-32"></Table.Head>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {#each classes as klass (klass.id)}
                  <Table.Row>
                    <Table.Cell class="font-medium">{klass.name}</Table.Cell>
                    <Table.Cell><Badge variant="secondary">{klass.niveau}</Badge></Table.Cell>
                    <Table.Cell class="ui:text-muted-foreground">{filiereLabel(klass.niveau)}</Table.Cell>
                    <Table.Cell class="text-right tabular-nums">{klass.studentCount}</Table.Cell>
                    <Table.Cell class="text-right">
                      <Button variant="secondary" size="sm" onclick={() => openClass(klass.id)}>
                        {$t('scolarite.classes.actions.open')}
                      </Button>
                    </Table.Cell>
                  </Table.Row>
                {/each}
              </Table.Body>
            </Table.Root>
          </div>

          {#if opened}
            <section class="space-y-3">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 class="text-sm font-semibold">{opened.name}</h2>
                  <p class="ui:text-muted-foreground text-sm">
                    {$t('scolarite.classes.roster.count', { count: opened.students.length })}
                  </p>
                </div>
                <div class="flex gap-2">
                  <Button variant="secondary" size="sm" onclick={openPicker}>
                    {$t('scolarite.classes.actions.add_students')}
                  </Button>
                  <Button variant="secondary" size="sm" onclick={closeClass}>
                    {$t('scolarite.actions.done')}
                  </Button>
                </div>
              </div>

              {#if opened.students.length === 0}
                <p class="ui:text-muted-foreground text-sm">{$t('scolarite.classes.roster.empty')}</p>
              {:else}
                <div class="overflow-x-auto rounded-md border">
                  <Table.Root>
                    <Table.Header>
                      <Table.Row>
                        <Table.Head>{$t('scolarite.classes.roster.student')}</Table.Head>
                        <Table.Head>{$t('scolarite.classes.roster.email')}</Table.Head>
                        <Table.Head class="w-32"></Table.Head>
                      </Table.Row>
                    </Table.Header>
                    <Table.Body>
                      {#each opened.students as student (student.profileId)}
                        <Table.Row>
                          <Table.Cell class="font-medium">{student.name}</Table.Cell>
                          <Table.Cell class="ui:text-muted-foreground">{student.email ?? '—'}</Table.Cell>
                          <Table.Cell class="text-right">
                            <Button
                              variant="secondary"
                              size="sm"
                              loading={classApi.isLoading}
                              onclick={() => removeStudent(student.profileId)}
                            >
                              {$t('scolarite.classes.actions.remove_student')}
                            </Button>
                          </Table.Cell>
                        </Table.Row>
                      {/each}
                    </Table.Body>
                  </Table.Root>
                </div>
              {/if}

              <!-- Leaving a class is not leaving the school, and the screen says
                   so where the gesture is. -->
              <p class="ui:text-muted-foreground text-sm">{$t('scolarite.classes.roster.removal_is_not_deletion')}</p>
            </section>
          {/if}
        {/if}
      </div>
    {/snippet}
  </Page.Body>
</Page.Root>

<Dialog.Root open={isPickerOpen} onOpenChange={handlePickerOpenChange}>
  <Dialog.Content class="max-h-[90vh] overflow-y-auto sm:max-w-lg">
    <Dialog.Header>
      <Dialog.Title>{$t('scolarite.classes.picker.title')}</Dialog.Title>
      <Dialog.Description>{$t('scolarite.classes.picker.description')}</Dialog.Description>
    </Dialog.Header>

    <div class="space-y-3">
      <Input bind:value={pickerSearch} placeholder={$t('scolarite.classes.picker.search')} onchange={runPickerSearch} />

      {#if isPickerLoading}
        <p class="ui:text-muted-foreground text-sm">{$t('scolarite.classes.picker.loading')}</p>
      {:else if pickerResults.length === 0}
        <p class="ui:text-muted-foreground text-sm">{$t('scolarite.classes.picker.empty')}</p>
      {:else}
        <ul class="divide-y rounded-md border">
          {#each pickerResults as member (member.id)}
            <li class="flex items-center justify-between gap-3 p-2">
              <div class="min-w-0">
                <p class="truncate text-sm font-medium">{member.name}</p>
                <p class="ui:text-muted-foreground truncate text-xs">{member.email}</p>
              </div>
              <Button
                variant="secondary"
                size="sm"
                disabled={seatedProfileIds.has(member.profileId ?? '')}
                onclick={() => seatStudent(member)}
              >
                {seatedProfileIds.has(member.profileId ?? '')
                  ? $t('scolarite.classes.picker.seated')
                  : $t('scolarite.classes.picker.seat')}
              </Button>
            </li>
          {/each}
        </ul>
      {/if}
    </div>
  </Dialog.Content>
</Dialog.Root>
