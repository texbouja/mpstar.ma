<script lang="ts">
  import { Spinner } from '@cio/ui/base/spinner';

  import { profile } from '$lib/utils/store/user';
  import { isFreePlan, currentOrg, isOrgAdmin } from '$lib/utils/store/org';
  import { orgApi } from '$features/org/api/org.svelte';
  import { subjectApi } from '$features/assessment/api';
  import { classApi } from '$features/cohort/api';
  import { t } from '$lib/utils/functions/translations';
  import { snackbar } from '$features/ui/snackbar/store';
  import type { OrgTeamMember } from '$lib/utils/types/org';
  import type { OrganizationTeamMembers } from '$features/org/utils/types';

  import { Badge } from '@cio/ui/base/badge';
  import { Input } from '@cio/ui/base/input';
  import { Button } from '@cio/ui/base/button';
  import { ComingSoon } from '$features/ui';
  import TeamMemberDialog from '../components/team-member-dialog.svelte';
  import * as Field from '@cio/ui/base/field';

  let isRemoving: number | null = $state(null);
  /**
   * Ouvrir un compte et corriger un compte passent par la même modale.
   *
   * L'invitation reste à côté et répond à un autre besoin : elle s'adresse à
   * quelqu'un qui a déjà une adresse et choisira son mot de passe. Celle-ci
   * s'adresse à l'équipe de la maison, à qui l'on donne une adresse de la
   * maison, active tout de suite.
   */
  let dialogOpen = $state(false);
  /** Le membre en cours de correction, ou `null` pour une création. */
  let editing = $state<OrganizationTeamMembers[number] | null>(null);

  const subjects = $derived(subjectApi.subjects);

  /**
   * Ce qu'enseigne chaque membre, indexé pour la liste.
   *
   * Un enregistrement simple plutôt qu'une `Map` : il est rebâti en entier à
   * chaque changement de `teamSubjects`, donc il n'a jamais besoin de la
   * réactivité d'une `SvelteMap`.
   */
  const subjectsByProfile = $derived.by(() => {
    const byProfile: Record<string, { id: string; shortName: string }[]> = {};

    for (const row of orgApi.teamSubjects) {
      const known = byProfile[row.profileId] ?? [];
      byProfile[row.profileId] = [...known, { id: row.subjectId, shortName: row.subjectShortName }];
    }

    return byProfile;
  });

  /** Le domaine de la maison, tel que l'API le compose derrière l'adresse. */
  const mailDomain = 'mpstar.ma';

  /** Les classes de l'établissement — la fiche en a besoin pour offrir le choix. */
  const ledgerClasses = $derived(classApi.classes);

  const editingClasses = $derived(
    editing?.profileId
      ? orgApi.teamClasses
          .filter((row) => row.profileId === editing?.profileId)
          .map((row) => ({ cohortId: row.cohortId, subjectId: row.subjectId }))
      : []
  );

  const editingSubjectIds = $derived(
    editing?.profileId ? (subjectsByProfile[editing.profileId] ?? []).map((subject) => subject.id) : []
  );

  function openCreate() {
    editing = null;
    dialogOpen = true;
  }

  function openEdit(member: OrganizationTeamMembers[number]) {
    editing = member;
    dialogOpen = true;
  }

  /** Which row is waiting on the server — the button of that row alone spins. */
  let togglingProfileId = $state<string | null>(null);

  /**
   * Le mot de passe qu'on vient de régénérer, montré **une fois**.
   *
   * Il ne survit ni à un rechargement ni à la fermeture : la base n'en garde
   * qu'une empreinte, et c'est le seul instant où il est lisible. L'écran le dit
   * en toutes lettres, sans quoi l'administrateur fermerait la ligne en croyant
   * pouvoir y revenir.
   */
  let issued = $state<{ email: string; password: string } | null>(null);

  /** Le filtre de la liste : un nom, une adresse, une matière, une classe. */
  let filter = $state('');

  /**
   * Ce que chaque membre tient, indexé pour la liste.
   *
   * La fiche du membre fait foi sur ces affectations, et l'emploi du temps s'y
   * conforme — c'est pourquoi elles s'affichent ici, à côté des matières, et
   * non seulement dans l'écran des classes.
   */
  const classesByProfile = $derived.by(() => {
    const byProfile: Record<string, string[]> = {};

    for (const row of orgApi.teamClasses) {
      const label = `${row.cohortName} · ${row.subjectShortName}`;
      byProfile[row.profileId] = [...(byProfile[row.profileId] ?? []), label];
    }

    return byProfile;
  });

  /**
   * Les membres retenus par le filtre.
   *
   * Le filtre porte sur tout ce que la ligne montre — nom, adresses, matières,
   * classes — parce qu'on cherche indifféremment « Sehli », « les profs de
   * physique » ou « qui tient MPSI-1 ».
   */
  const visibleMembers = $derived.by(() => {
    const needle = filter.trim().toLowerCase();

    if (needle === '') return orgApi.teamMembers;

    return orgApi.teamMembers.filter((member) => {
      const profileId = member.profileId ?? '';
      const haystack = [
        member.fullname,
        member.email,
        member.contactEmail ?? '',
        ...(subjectsByProfile[profileId] ?? []).map((subject) => subject.shortName),
        ...(classesByProfile[profileId] ?? [])
      ]
        .join(' ')
        .toLowerCase();

      return haystack.includes(needle);
    });
  });

  /**
   * Peut-on inviter ce membre ?
   *
   * Il faut une adresse **du dehors** : le message porte le mot de passe, et
   * l'envoyer dans la boîte de la maison l'enfermerait derrière lui-même.
   */
  function canInvite(member: OrganizationTeamMembers[number]): boolean {
    return Boolean(member.profileId && member.contactEmail && member.contactEmail !== member.email);
  }

  async function onInvite(member: OrganizationTeamMembers[number]) {
    if (!member.profileId) return;

    togglingProfileId = member.profileId;
    await orgApi.inviteTeamMember(member.profileId);
    togglingProfileId = null;
  }

  async function onRegeneratePassword(member: OrganizationTeamMembers[number]) {
    if (!member.profileId) return;

    togglingProfileId = member.profileId;
    const password = await orgApi.regenerateTeamMemberPassword(member.profileId);
    togglingProfileId = null;

    if (password) issued = { email: member.email, password };
  }

  async function onToggleActive(profileId: string, active: boolean) {
    togglingProfileId = profileId;
    await orgApi.setTeamMemberActive(profileId, active);
    togglingProfileId = null;
  }

  async function onRemove(id: number) {
    // Prevent free plan users from bypassing UI restrictions
    if ($isFreePlan) {
      snackbar.error('upgrade.required');
      return;
    }

    isRemoving = id;
    await orgApi.removeTeamMember(id);

    if (orgApi.success) {
      snackbar.success('snackbar.team_members.remove_success');
    } else {
      snackbar.error('snackbar.team_members.remove_fail');
    }

    isRemoving = null;
  }

  const isTeamMemberAdmin = (members: OrgTeamMember[], profileId: string | undefined) => {
    return members.some((member) => member.profileId === profileId && member.isAdmin);
  };

  $effect(() => {
    if (!$currentOrg) return;

    orgApi.getOrgTeam();
    orgApi.getTeamSubjects();
    orgApi.getTeamClasses();
    subjectApi.list();
    classApi.list();
  });
</script>

<Field.Group class="w-full max-w-3xl! px-2">
  <!--
    Composing the team is an act of administration. Every route behind this
    form — the invite, the link invite, the removal — is orgAdmin, so a TUTOR
    or a STAFF was being offered a form that answers 403. Absent, not disabled.
  -->
  {#if $isOrgAdmin}
    <!--
      Ouvrir un compte, en premier parce que c'est le geste courant. Le
      formulaire vit dans la modale : le meme sert a corriger, et deux
      formulaires auraient fini par diverger.
    -->
    <Field.Set>
      <Field.Legend>{$t('course.navItem.people.teams.create.heading')}</Field.Legend>
      <Field.Description class="mb-5">{$t('course.navItem.people.teams.create.description')}</Field.Description>
      <div>
        <Button onclick={openCreate} disabled={$isFreePlan}>
          {$t('course.navItem.people.teams.create.submit')}
        </Button>
      </div>
    </Field.Set>

    <Field.Separator />
  {/if}

  <Field.Set>
    <Field.Legend>{$t('course.navItem.people.teams.members')}</Field.Legend>
    <Field.Group>
      <Field.Field>
        <Input bind:value={filter} placeholder={$t('course.navItem.people.teams.filter')} />
      </Field.Field>
      {#if orgApi.isLoading && orgApi.teamMembers.length === 0}
        <Spinner class="size-10! text-blue-700!" />
      {:else if orgApi.teamMembers.length > 0}
        {#each visibleMembers as teamMember (teamMember.id)}
          <Field.Field>
            <div class="flex items-center justify-between">
              <div class="flex min-w-0 flex-wrap items-center gap-y-1">
                <!--
                  Le nom d'abord : c'est ainsi qu'on parle d'un collègue.
                  L'adresse suit, en second, parce qu'elle sert à le joindre et
                  non à le reconnaître.
                -->
                <div class="mr-3 min-w-0">
                  <p class="truncate text-sm font-medium">
                    {teamMember.fullname || teamMember.email}
                  </p>
                  {#if teamMember.fullname}
                    <p class="ui:text-muted-foreground truncate text-xs">
                      {teamMember.email}{teamMember.contactEmail && teamMember.contactEmail !== teamMember.email
                        ? ` · ${teamMember.contactEmail}`
                        : ''}
                    </p>
                  {/if}
                </div>
                <Badge variant="secondary" class="mr-3 text-xs">{$t(teamMember.role)}</Badge>
                {#each subjectsByProfile[teamMember.profileId ?? ''] ?? [] as taught (taught.id)}
                  <Badge variant="outline" class="mr-2 text-xs">{taught.shortName}</Badge>
                {/each}
                <!-- Les classes tenues : la fiche fait foi, l'emploi du temps suit. -->
                {#each classesByProfile[teamMember.profileId ?? ''] ?? [] as held (held)}
                  <Badge variant="secondary" class="mr-2 text-xs">{held}</Badge>
                {/each}
                {#if teamMember.active === false}
                  <Badge variant="outline" class="bg-red-100 text-xs text-red-700 dark:bg-red-900 dark:text-red-100">
                    {$t('course.navItem.people.teams.status.deactivated')}
                  </Badge>
                {/if}
                {#if !teamMember.verified}
                  <Badge variant="outline" class="bg-yellow-200 text-xs text-yellow-700 dark:bg-yellow-700">
                    {$t('course.navItem.people.teams.invite_sent')}
                  </Badge>
                {:else if teamMember.profileId === $profile.id}
                  <ComingSoon label={$t('course.navItem.people.teams.you')} />
                {/if}
              </div>
              {#if teamMember.profileId !== $profile.id && isTeamMemberAdmin(orgApi.teamMembers, $profile.id)}
                <div class="flex shrink-0 items-center gap-1">
                  {#if teamMember.profileId}
                    <Button variant="ghost" onclick={() => openEdit(teamMember)}>
                      {$t('course.navItem.people.teams.create.edit')}
                    </Button>
                    <!--
                      Closing an account rather than removing it: the person keeps
                      their history and their mailbox keeps its messages, and one
                      press puts them back.
                    -->
                    {#if canInvite(teamMember)}
                      <Button
                        variant="ghost"
                        onclick={() => onInvite(teamMember)}
                        loading={togglingProfileId === teamMember.profileId}
                        disabled={togglingProfileId === teamMember.profileId}
                      >
                        {$t('course.navItem.people.teams.invite')}
                      </Button>
                    {/if}
                    <Button
                      variant="ghost"
                      onclick={() => onRegeneratePassword(teamMember)}
                      loading={togglingProfileId === teamMember.profileId}
                      disabled={togglingProfileId === teamMember.profileId}
                    >
                      {$t('course.navItem.people.teams.password.regenerate')}
                    </Button>
                    <Button
                      variant="ghost"
                      onclick={() => onToggleActive(teamMember.profileId!, teamMember.active === false)}
                      loading={togglingProfileId === teamMember.profileId}
                      disabled={togglingProfileId === teamMember.profileId}
                    >
                      {teamMember.active === false
                        ? $t('course.navItem.people.teams.status.reactivate')
                        : $t('course.navItem.people.teams.status.deactivate')}
                    </Button>
                  {/if}
                  <Button
                    variant="ghost"
                    onclick={() => onRemove(teamMember.id)}
                    loading={isRemoving === teamMember.id}
                    disabled={isRemoving === teamMember.id}
                    class="text-red-500 hover:text-red-700"
                  >
                    {$t('course.navItem.people.teams.remove')}
                  </Button>
                </div>
              {/if}
            </div>
          </Field.Field>
        {/each}
      {/if}
    </Field.Group>
  </Field.Set>
</Field.Group>

{#if issued}
  <!--
    Hors de la liste, et non dans la ligne : on lit ces deux valeurs pour les
    recopier, souvent sur un papier, et une ligne de tableau est le plus mauvais
    endroit pour cela.
  -->
  <Field.Set class="mt-6 rounded-md border p-4">
    <Field.Legend>{$t('course.navItem.people.teams.password.issued_heading')}</Field.Legend>
    <Field.Description>{$t('course.navItem.people.teams.password.issued_once')}</Field.Description>
    <p class="mt-3 font-mono text-sm">{issued.email}</p>
    <p class="font-mono text-lg font-semibold">{issued.password}</p>
    <div class="mt-3">
      <Button variant="secondary" size="sm" onclick={() => (issued = null)}>
        {$t('course.navItem.people.teams.password.hide')}
      </Button>
    </div>
  </Field.Set>
{/if}

<!--
  Montée seulement pendant qu'elle est ouverte : chaque ouverture construit un
  formulaire neuf, rempli des valeurs enregistrées. Laisser le composant en
  place obligerait à le resynchroniser à l'ouverture — ce que `onOpenChange` ne
  permet pas, puisqu'il ne se déclenche pas quand le parent pose `open`.
-->
{#if $isOrgAdmin && dialogOpen}
  <TeamMemberDialog
    open={dialogOpen}
    member={editing}
    {subjects}
    memberSubjectIds={editingSubjectIds}
    classes={ledgerClasses}
    memberClasses={editingClasses}
    {mailDomain}
    onOpenChange={(next) => (dialogOpen = next)}
  />
{/if}
