<script lang="ts">
  import * as Page from '@cio/ui/base/page';
  import { Input } from '@cio/ui/base/input';
  import { Textarea } from '@cio/ui/base/textarea';
  import { Label } from '@cio/ui/base/label';
  import * as Select from '@cio/ui/base/select';
  import { Separator } from '@cio/ui/base/separator';
  import { Button } from '@cio/ui/base/button';
  import { t } from '$lib/utils/functions/translations';
  import { cohortApi } from '$features/cohort/api';
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { currentOrgPath, isOrgAdmin } from '$lib/utils/store/org';
  import { profile } from '$lib/utils/store/user';
  import { PREPA_NIVEAUX, ROLE, getFiliereOfNiveau } from '@cio/utils/constants';
  import GoalsSection from '$features/cohort/components/goals/goals-section.svelte';

  /** Select needs a string for "no niveau"; the API stores null. */
  const NO_NIVEAU = 'none';

  let { data } = $props();
  const cohortId = data.cohortId as string;

  let name = $state('');
  let description = $state('');
  let status = $state<'ACTIVE' | 'INACTIVE' | 'ARCHIVED'>('ACTIVE');
  /**
   * The year of a cursus this class is in. `NO_NIVEAU` is the sentinel for "not
   * a class": Select works on strings, and null is what the API stores.
   */
  let niveau = $state<string>(NO_NIVEAU);
  let isSaving = $state(false);

  $effect(() => {
    const item = cohortApi.cohort;
    if (item) {
      name = item.name;
      description = item.description ?? '';
      status = (item.status as 'ACTIVE' | 'INACTIVE' | 'ARCHIVED') ?? 'ACTIVE';
      niveau = item.niveau ?? NO_NIVEAU;
    }
  });

  const currentMemberRole = $derived(cohortApi.members.find((m) => m.profileId === $profile.id)?.roleId ?? null);
  const canManageGoals = $derived(
    Boolean($isOrgAdmin) || currentMemberRole === ROLE.ADMIN || currentMemberRole === ROLE.TUTOR
  );

  /**
   * The filière this niveau leads to. Two of them — a PCSI class — is not a gap
   * to fill: the split into PC or PSI only happens in the second year, so the
   * screen shows it as a normal indetermination.
   */
  const filiere = $derived(getFiliereOfNiveau(niveau === NO_NIVEAU ? null : niveau));

  const niveauOptions = [
    { value: NO_NIVEAU, label: $t('cohorts.settings.niveau_none') },
    ...PREPA_NIVEAUX.map((value) => ({ value, label: value }))
  ];

  const statusOptions = [
    { value: 'ACTIVE', label: $t('cohorts.status.active') || 'Active' },
    { value: 'INACTIVE', label: $t('cohorts.status.inactive') || 'Inactive' },
    { value: 'ARCHIVED', label: $t('cohorts.status.archived') || 'Archived' }
  ];

  const hasUnsavedChanges = $derived.by(() => {
    const currentCohort = cohortApi.cohort;
    if (!currentCohort) {
      return false;
    }

    return (
      name.trim() !== currentCohort.name ||
      description.trim() !== (currentCohort.description ?? '') ||
      status !== ((currentCohort.status as 'ACTIVE' | 'INACTIVE' | 'ARCHIVED') ?? 'ACTIVE') ||
      niveau !== (currentCohort.niveau ?? NO_NIVEAU)
    );
  });

  async function handleSave() {
    isSaving = true;

    try {
      await cohortApi.updateCohort(cohortId, {
        name: name.trim() || undefined,
        description: description.trim() || null,
        status,
        niveau: niveau === NO_NIVEAU ? null : (niveau as (typeof PREPA_NIVEAUX)[number])
      });
    } finally {
      isSaving = false;
    }
  }

  function handleDiscard() {
    const currentCohort = cohortApi.cohort;
    if (!currentCohort) return;

    name = currentCohort.name;
    description = currentCohort.description ?? '';
    status = (currentCohort.status as 'ACTIVE' | 'INACTIVE' | 'ARCHIVED') ?? 'ACTIVE';
    niveau = currentCohort.niveau ?? NO_NIVEAU;
  }

  async function handleDelete() {
    if (
      !confirm(
        $t('cohorts.settings.confirm_delete') || 'Are you sure you want to delete this cohort? This cannot be undone.'
      )
    ) {
      return;
    }
    await cohortApi.deleteCohort(cohortId);
    goto(resolve(`${$currentOrgPath}/cohorts`, {}));
  }
</script>

<Page.Root class="mx-auto flex w-[90%] px-4 md:max-w-2xl lg:max-w-3xl">
  <Page.Header>
    <Page.HeaderContent>
      <Page.Title>{$t('cohorts.sidebar.settings') || 'Settings'}</Page.Title>
    </Page.HeaderContent>
  </Page.Header>
  <Page.Body>
    {#snippet child()}
      <div class="w-full px-4 py-6">
        <div class="flex flex-col gap-6">
          <section>
            <h2 class="mb-4 text-sm font-semibold">{$t('cohorts.settings.general') || 'General'}</h2>
            <div class="flex flex-col gap-4">
              <div class="flex flex-col gap-1.5">
                <Label for="cohort-name">{$t('cohorts.settings.name_label') || 'Name'} *</Label>
                <Input id="cohort-name" bind:value={name} maxlength={255} />
              </div>

              <div class="flex flex-col gap-1.5">
                <Label for="cohort-desc">{$t('cohorts.settings.description_label') || 'Description'}</Label>
                <Textarea id="cohort-desc" bind:value={description} rows={4} maxlength={2000} />
              </div>

              <div class="flex flex-col gap-1.5">
                <Label>{$t('cohorts.settings.status_label') || 'Status'}</Label>
                <Select.Root type="single" bind:value={status}>
                  <Select.Trigger class="w-48">
                    {statusOptions.find((o) => o.value === status)?.label}
                  </Select.Trigger>
                  <Select.Content style="z-index: 500 !important">
                    {#each statusOptions as option (option.value)}
                      <Select.Item value={option.value}>{option.label}</Select.Item>
                    {/each}
                  </Select.Content>
                </Select.Root>
              </div>

              <div class="flex flex-col gap-1.5">
                <Label>{$t('cohorts.settings.niveau_label')}</Label>
                <Select.Root type="single" bind:value={niveau}>
                  <Select.Trigger class="w-48">
                    {niveauOptions.find((option) => option.value === niveau)?.label}
                  </Select.Trigger>
                  <Select.Content style="z-index: 500 !important">
                    {#each niveauOptions as option (option.value)}
                      <Select.Item value={option.value}>{option.label}</Select.Item>
                    {/each}
                  </Select.Content>
                </Select.Root>
                <!--
                  La filière n'est dite que par une seconde année. Une première
                  année n'affiche rien de tel : elle n'a pas encore de filière,
                  et l'annoncer laisserait croire que le choix est fait.
                -->
                <p class="ui:text-muted-foreground text-sm">
                  {#if filiere && filiere !== niveau}
                    {$t('cohorts.settings.niveau_filiere', { filiere })}
                  {:else}
                    {$t('cohorts.settings.niveau_help')}
                  {/if}
                </p>
              </div>
            </div>
          </section>

          <Separator />

          <GoalsSection {cohortId} canManage={canManageGoals} />

          <Separator />

          <section>
            <h2 class="mb-1 text-sm font-semibold text-red-600">
              {$t('cohorts.settings.danger_zone') || 'Danger Zone'}
            </h2>
            <p class="text-muted-foreground mb-4 text-sm">
              {$t('cohorts.settings.delete_description') ||
                'Once deleted, this cohort and all its data cannot be recovered.'}
            </p>
            <Button variant="destructive" onclick={handleDelete} disabled={cohortApi.isLoading}>
              {$t('cohorts.settings.delete') || 'Delete Cohort'}
            </Button>
          </section>
        </div>
      </div>
    {/snippet}
  </Page.Body>
  <Page.SettingsActions
    hasChanges={hasUnsavedChanges}
    loading={isSaving}
    disabled={isSaving}
    statusLabel={$t('common.unsaved_changes.label')}
    discardLabel={$t('common.discard')}
    saveLabel={$t('common.save_changes')}
    onSave={handleSave}
    onDiscard={handleDiscard}
  />
</Page.Root>
