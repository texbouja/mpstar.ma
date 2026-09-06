<script lang="ts">
  import { Spinner } from '@cio/ui/base/spinner';

  import { profile } from '$lib/utils/store/user';
  import { isFreePlan, currentOrg, isOrgAdmin } from '$lib/utils/store/org';
  import { orgApi } from '$features/org/api/org.svelte';
  import { subjectApi } from '$features/assessment/api';
  import { classApi } from '$features/cohort/api';
  import { ROLE } from '@cio/utils/constants';
  import TeamMemberRow from '../components/team-member-row.svelte';
  import { t } from '$lib/utils/functions/translations';
  import { snackbar } from '$features/ui/snackbar/store';
  import type { OrgTeamMember } from '$lib/utils/types/org';
  import type { OrganizationTeamMembers } from '$features/org/utils/types';

  import { Input } from '@cio/ui/base/input';
  import { Button } from '@cio/ui/base/button';
  import TeamMemberDialog from '../components/team-member-dialog.svelte';
  import * as Dialog from '@cio/ui/base/dialog';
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
  let issued = $state<{ email: string; password: string; sent: boolean } | null>(null);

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
   * Les trois sections de la liste.
   *
   * Un enseignant, un membre de la scolarité et un administrateur ne se
   * regardent pas avec les mêmes questions : du premier on veut savoir ce qu'il
   * enseigne et où, des deux autres seulement comment les joindre. Et sous le
   * titre « Enseignants », répéter « Tuteur » trente-trois fois n'apprend rien.
   */
  const SECTIONS = [
    { key: 'admins', roleId: ROLE.ADMIN, showsTeaching: false },
    { key: 'scolarite', roleId: ROLE.STAFF, showsTeaching: false },
    // Les enseignants en dernier : c'est la liste la plus longue, et la mettre
    // en tête repousserait les deux autres sous la ligne de flottaison.
    { key: 'teachers', roleId: ROLE.TUTOR, showsTeaching: true }
  ] as const;

  function membersOfRole(roleId: number) {
    return visibleMembers.filter((member) => member.roleId === roleId);
  }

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
    const password = await orgApi.inviteTeamMember(member.profileId);
    togglingProfileId = null;

    // Montré **aussi** quand il a été envoyé : un courriel se perd, atterrit
    // dans les indésirables, ou arrive quand la personne est en cours.
    if (password) issued = { email: member.email, password, sent: true };
  }

  async function onRegeneratePassword(member: OrganizationTeamMembers[number]) {
    if (!member.profileId) return;

    togglingProfileId = member.profileId;
    const password = await orgApi.regenerateTeamMemberPassword(member.profileId);
    togglingProfileId = null;

    if (password) issued = { email: member.email, password, sent: false };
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
        <!--
          Trois sections, pas une liste : le rôle devient un titre au lieu d'une
          étiquette répétée sur chaque ligne.
        -->
        {#each SECTIONS as section (section.key)}
          {#if membersOfRole(section.roleId).length > 0}
            <div class="mt-4">
              <h3 class="ui:text-muted-foreground mb-1 text-xs font-semibold tracking-wide uppercase">
                {$t(`course.navItem.people.teams.section.${section.key}`)}
              </h3>
              <div class="rounded-md border px-3">
                {#each membersOfRole(section.roleId) as teamMember (teamMember.id)}
                  <TeamMemberRow
                    member={teamMember}
                    showsTeaching={section.showsTeaching}
                    subjects={(subjectsByProfile[teamMember.profileId ?? ''] ?? []).map((subject) => subject.shortName)}
                    classes={classesByProfile[teamMember.profileId ?? ''] ?? []}
                    canInvite={canInvite(teamMember)}
                    canAct={teamMember.profileId !== $profile.id && isTeamMemberAdmin(orgApi.teamMembers, $profile.id)}
                    isProtected={teamMember.isProtected === true}
                    busy={togglingProfileId === teamMember.profileId || isRemoving === teamMember.id}
                    isSelf={teamMember.profileId === $profile.id}
                    onEdit={() => openEdit(teamMember)}
                    onInvite={() => onInvite(teamMember)}
                    onRegenerate={() => onRegeneratePassword(teamMember)}
                    onToggleActive={() => onToggleActive(teamMember.profileId!, teamMember.active === false)}
                    onRemove={() => onRemove(teamMember.id)}
                  />
                {/each}
              </div>
            </div>
          {/if}
        {/each}
      {/if}
    </Field.Group>
  </Field.Set>
</Field.Group>

<!--
  **Une modale et non un encart en bas de page.** L'encart existait déjà, mais
  sous une liste de trente-trois membres : on cliquait au milieu et la
  révélation apparaissait hors de l'écran. Un mot de passe qu'on ne peut lire
  qu'une fois doit s'imposer, pas se laisser chercher.
-->
<Dialog.Root open={issued !== null} onOpenChange={(open) => !open && (issued = null)}>
  <Dialog.Content class="ui:max-w-md">
    <Dialog.Header>
      <Dialog.Title>{$t('course.navItem.people.teams.password.issued_heading')}</Dialog.Title>
      <Dialog.Description>
        {issued?.sent
          ? $t('course.navItem.people.teams.password.issued_and_sent')
          : $t('course.navItem.people.teams.password.issued_once')}
      </Dialog.Description>
    </Dialog.Header>

    <div class="rounded-md border p-3">
      <p class="ui:text-muted-foreground font-mono text-sm">{issued?.email}</p>
      <p class="mt-1 font-mono text-xl font-semibold tracking-wide select-all">{issued?.password}</p>
    </div>

    <Dialog.Footer>
      <Button onclick={() => (issued = null)}>{$t('course.navItem.people.teams.password.hide')}</Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>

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
