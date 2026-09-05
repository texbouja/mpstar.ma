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
  import { ORG_TEAM_INVITE_ROLES, ROLE } from '@cio/utils/constants';
  import { ROLE_LABEL } from '$lib/utils/constants/roles';
  import { validateEmailInString } from '$lib/utils/functions/validator';

  import { Badge } from '@cio/ui/base/badge';
  import { Checkbox } from '@cio/ui/base/checkbox';
  import { Input } from '@cio/ui/base/input';
  import { Button } from '@cio/ui/base/button';
  import { ComingSoon } from '$features/ui';
  import * as Field from '@cio/ui/base/field';

  let emailsStr = $state('');
  let errorMessage = $state('');
  let role = $state(ROLE.TUTOR.toString());
  let isRemoving: number | null = $state(null);

  /**
   * Creating a colleague outright, beside the invitation.
   *
   * The two answer different needs and both stay: an invitation is for someone
   * who already has an address and will choose their own password; this is for
   * the house's own staff, given an address of the house and active a minute
   * later.
   */
  const newMember = $state({ fullname: '', localPart: '', roleId: ROLE.TUTOR.toString(), contactEmail: '' });
  let newMemberSubjects = $state<string[]>([]);
  /** The address the platform actually opened, shown once the account exists. */
  let createdAddress = $state('');

  const subjects = $derived(subjectApi.subjects);
  const canCreate = $derived(newMember.fullname.trim().length > 1 && newMember.localPart.trim().length > 1);

  /**
   * What each member teaches, indexed for the listing.
   *
   * A plain record rather than a `Map`: it is rebuilt whole on every change of
   * `teamSubjects`, so it never needs the reactivity of a `SvelteMap`.
   */
  const subjectsByProfile = $derived.by(() => {
    const byProfile: Record<string, string[]> = {};

    for (const row of orgApi.teamSubjects) {
      byProfile[row.profileId] = [...(byProfile[row.profileId] ?? []), row.subjectShortName];
    }

    return byProfile;
  });

  function toggleNewMemberSubject(subjectId: string, checked: boolean) {
    newMemberSubjects = checked
      ? [...newMemberSubjects, subjectId]
      : newMemberSubjects.filter((id) => id !== subjectId);
  }

  /** Which row is waiting on the server — the button of that row alone spins. */
  let togglingProfileId = $state<string | null>(null);

  async function onToggleActive(profileId: string, active: boolean) {
    togglingProfileId = profileId;
    await orgApi.setTeamMemberActive(profileId, active);
    togglingProfileId = null;
  }

  async function onCreateMember() {
    if (!canCreate) return;

    createdAddress = '';

    const created = await orgApi.createTeamMember({
      fullname: newMember.fullname.trim(),
      localPart: newMember.localPart.trim().toLowerCase(),
      roleId: parseInt(newMember.roleId),
      contactEmail: newMember.contactEmail.trim(),
      subjectIds: newMemberSubjects
    });

    if (created) {
      createdAddress = created.email;
      newMember.fullname = '';
      newMember.localPart = '';
      newMember.contactEmail = '';
      newMemberSubjects = [];
    }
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

    <!--
      Creating a colleague outright. The invitation above stays: it is for
      someone who already has an address. This one gives an address of the
      house and opens the account at once — no link to click, no waiting.
    -->
    <Field.Set>
      <Field.Legend>{$t('course.navItem.people.teams.create.heading')}</Field.Legend>
      <Field.Description class="mb-5">{$t('course.navItem.people.teams.create.description')}</Field.Description>

      <Field.Group>
        <div class="grid gap-4 lg:grid-cols-2">
          <Field.Field>
            <Field.Label for="member-fullname">{$t('course.navItem.people.teams.create.fullname')}</Field.Label>
            <Input id="member-fullname" bind:value={newMember.fullname} disabled={$isFreePlan} />
          </Field.Field>

          <Field.Field>
            <Field.Label for="member-local">{$t('course.navItem.people.teams.create.address')}</Field.Label>
            <div class="flex items-center gap-2">
              <Input id="member-local" bind:value={newMember.localPart} class="min-w-0" disabled={$isFreePlan} />
              <span class="ui:text-muted-foreground text-sm whitespace-nowrap">@mpstar.ma</span>
            </div>
            {#if orgApi.errors.localPart}
              <Field.Error>{orgApi.errors.localPart}</Field.Error>
            {/if}
          </Field.Field>
        </div>

        <div class="grid gap-4 lg:grid-cols-2">
          <Field.Field>
            <Field.Label for="member-role">{$t('course.navItem.people.teams.role')}</Field.Label>
            <Select.Root type="single" bind:value={newMember.roleId} disabled={$isFreePlan}>
              <Select.Trigger id="member-role" class="ui:w-full ui:max-w-none">
                {$t(ROLE_LABEL[parseInt(newMember.roleId)])}
              </Select.Trigger>
              <Select.Content>
                {#each ORG_TEAM_INVITE_ROLES as inviteRole (inviteRole)}
                  <Select.Item value={inviteRole.toString()}>{$t(ROLE_LABEL[inviteRole])}</Select.Item>
                {/each}
              </Select.Content>
            </Select.Root>
          </Field.Field>

          <Field.Field>
            <Field.Label for="member-contact">{$t('course.navItem.people.teams.create.contact_email')}</Field.Label>
            <Input id="member-contact" type="email" bind:value={newMember.contactEmail} disabled={$isFreePlan} />
            <Field.Description>{$t('course.navItem.people.teams.create.contact_help')}</Field.Description>
          </Field.Field>
        </div>

        <!-- The discipline, asked here because this is the moment it is known.
             Nothing else in the application recorded who teaches what. -->
        <Field.Field>
          <Field.Label>{$t('course.navItem.people.teams.create.subjects')}</Field.Label>
          {#if subjects.length === 0}
            <Field.Description>{$t('course.navItem.people.teams.create.no_subject')}</Field.Description>
          {:else}
            <div class="flex flex-wrap gap-3">
              {#each subjects as subject (subject.id)}
                <label class="flex items-center gap-2 text-sm">
                  <Checkbox
                    checked={newMemberSubjects.includes(subject.id)}
                    onCheckedChange={(checked) => toggleNewMemberSubject(subject.id, checked === true)}
                  />
                  {subject.name}
                </label>
              {/each}
            </div>
          {/if}
        </Field.Field>

        <Field.Description>{$t('course.navItem.people.teams.create.password_notice')}</Field.Description>

        {#if createdAddress}
          <Field.Description class="ui:text-primary">
            {$t('course.navItem.people.teams.create.done', { email: createdAddress })}
          </Field.Description>
        {/if}

        <div class="flex justify-end">
          <Button
            onclick={onCreateMember}
            loading={orgApi.isLoading}
            disabled={!canCreate || orgApi.isLoading || $isFreePlan}
          >
            {$t('course.navItem.people.teams.create.submit')}
          </Button>
        </div>
      </Field.Group>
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
              <div class="flex items-center">
                <p class="mr-3 text-sm text-gray-500 dark:text-white">
                  {teamMember.email}
                </p>
                <Badge variant="secondary" class="mr-3 text-xs">{$t(teamMember.role)}</Badge>
                {#each subjectsByProfile[teamMember.profileId ?? ''] ?? [] as taught (taught)}
                  <Badge variant="outline" class="mr-2 text-xs">{taught}</Badge>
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
                <div class="flex items-center gap-1">
                  {#if teamMember.profileId}
                    <!--
                      Closing an account rather than removing it: the person keeps
                      their history and their mailbox keeps its messages, and one
                      press puts them back.
                    -->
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
