<script lang="ts">
  import * as Select from '@cio/ui/base/select';
  import { Spinner } from '@cio/ui/base/spinner';
  import CopyIcon from '@lucide/svelte/icons/copy';

  import { profile } from '$lib/utils/store/user';
  import { getAppOrigin, isFreePlan, currentOrg, isOrgAdmin } from '$lib/utils/store/org';
  import { orgApi } from '$features/org/api/org.svelte';
  import { subjectApi } from '$features/assessment/api';
  import { t } from '$lib/utils/functions/translations';
  import { snackbar } from '$features/ui/snackbar/store';
  import type { OrgTeamMember } from '$lib/utils/types/org';
  import type { OrganizationTeamMembers } from '$features/org/utils/types';
  import { ORG_TEAM_INVITE_ROLES, ROLE } from '@cio/utils/constants';
  import { ROLE_LABEL } from '$lib/utils/constants/roles';
  import { validateEmailInString } from '$lib/utils/functions/validator';

  import { Badge } from '@cio/ui/base/badge';
  import { Input } from '@cio/ui/base/input';
  import { Button } from '@cio/ui/base/button';
  import { ComingSoon } from '$features/ui';
  import TeamMemberDialog from '../components/team-member-dialog.svelte';
  import * as Field from '@cio/ui/base/field';

  let emailsStr = $state('');
  let errorMessage = $state('');
  let role = $state(ROLE.TUTOR.toString());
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

  function buildLinkInviteUrl(token: string): string {
    return `${getAppOrigin()}/invite/link/${encodeURIComponent(token)}`;
  }

  async function onCopyInviteLink() {
    if ($isFreePlan) {
      snackbar.error('upgrade.required');
      return;
    }

    await orgApi.generateLinkInvite(parseInt(role));
    const linkInviteToken = orgApi.linkInvite?.token;

    if (!linkInviteToken) return;

    await navigator.clipboard.writeText(buildLinkInviteUrl(linkInviteToken));
  }

  async function onSendInvite() {
    // Prevent free plan users from bypassing UI restrictions
    if ($isFreePlan) {
      snackbar.error('upgrade.required');
      return;
    }

    const { hasError, error: _error, emails } = validateEmailInString(emailsStr);

    if (hasError) {
      errorMessage = _error;
      return;
    }

    errorMessage = '';
    await orgApi.inviteTeamMembers(emails, parseInt(role));

    if (orgApi.success) {
      snackbar.success('snackbar.team_members.invite_sent');
      emailsStr = '';
    } else {
      // Errors are handled by orgApi, but check for field-specific errors
      if (orgApi.errors.emails) {
        errorMessage = orgApi.errors.emails;
      } else if (orgApi.errors.general) {
        snackbar.error(orgApi.errors.general);
      }
    }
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
    subjectApi.list();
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

    <Field.Set>
      <Field.Legend>{$t('course.navItem.people.teams.add')}</Field.Legend>
      <Field.Description class="mb-5">{$t('course.navItem.people.teams.add_team')}</Field.Description>

      <div class="flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,1fr)_16rem_auto] lg:items-start">
        <Field.Field class="min-w-0">
          <Input
            placeholder={$t('course.navItem.people.teams.placeholder')}
            bind:value={emailsStr}
            class="w-full"
            disabled={$isFreePlan}
          />
          {#if errorMessage}
            <Field.Error>{errorMessage}</Field.Error>
          {/if}
        </Field.Field>

        <div class="w-full lg:w-64">
          <Select.Root type="single" bind:value={role} disabled={$isFreePlan}>
            <Select.Trigger id="invite-role" class="ui:w-full ui:max-w-none">
              <p>{role ? $t(ROLE_LABEL[role]) : $t('course.navItem.people.teams.select_role')}</p>
            </Select.Trigger>
            <Select.Content>
              {#each ORG_TEAM_INVITE_ROLES as invitableRole (invitableRole)}
                <Select.Item value={invitableRole.toString()}>{$t(ROLE_LABEL[invitableRole])}</Select.Item>
              {/each}
            </Select.Content>
          </Select.Root>

          <Button
            variant="link"
            size="sm"
            class="h-auto justify-start"
            onclick={onCopyInviteLink}
            loading={orgApi.isLoading}
            disabled={orgApi.isLoading || $isFreePlan}
          >
            <CopyIcon size={14} />
            {$t('course.navItem.people.teams.link_invite.copy_invite_link')}
          </Button>
        </div>

        <div class="lg:self-start">
          <Button
            variant="default"
            onclick={onSendInvite}
            loading={orgApi.isLoading}
            disabled={orgApi.isLoading || $isFreePlan}
          >
            {$t('course.navItem.people.teams.send_invite')}
          </Button>
        </div>
      </div>
    </Field.Set>

    <Field.Separator />
  {/if}

  <Field.Set>
    <Field.Legend>{$t('course.navItem.people.teams.members')}</Field.Legend>
    <Field.Group>
      {#if orgApi.isLoading && orgApi.teamMembers.length === 0}
        <Spinner class="size-10! text-blue-700!" />
      {:else if orgApi.teamMembers.length > 0}
        {#each orgApi.teamMembers as teamMember (teamMember.id)}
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
                      {teamMember.email}{teamMember.contactEmail ? ` · ${teamMember.contactEmail}` : ''}
                    </p>
                  {/if}
                </div>
                <Badge variant="secondary" class="mr-3 text-xs">{$t(teamMember.role)}</Badge>
                {#each subjectsByProfile[teamMember.profileId ?? ''] ?? [] as taught (taught.id)}
                  <Badge variant="outline" class="mr-2 text-xs">{taught.shortName}</Badge>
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
    {mailDomain}
    onOpenChange={(next) => (dialogOpen = next)}
  />
{/if}
