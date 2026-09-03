<script lang="ts">
  import * as Table from '@cio/ui/base/table';
  import { Checkbox } from '@cio/ui/base/checkbox';
  import type { OrganizationAudienceMember } from '$features/org/utils/types';
  import { t } from '$lib/utils/functions/translations';
  import AudienceMemberRow from './audience-member-row.svelte';
  import { resolve } from '$app/paths';

  interface Header {
    key: string;
    value: string;
  }

  interface Props {
    headers: Header[];
    rows: OrganizationAudienceMember[];
    allPageSelected: boolean;
    somePageSelected: boolean;
    onToggleSelectAll: () => void;
    isRowSelected: (rowId: string) => boolean;
    onToggleRow: (rowId: string) => void;
    inviteActionEmail: string | null;
    deletingMemberId: string | null;
    canDeleteMembers: boolean;
    /**
     * A learner's page shows their course analytics, which stays a team-member
     * route. Without it the name is plain text, not a link that redirects away.
     */
    canViewMemberDetail: boolean;
    /**
     * Whether a selection leads anywhere. Assigning courses is the only bulk
     * action, so a role without it was offered checkboxes and then no command —
     * a selection that does nothing reads as a broken screen, not as a limit.
     */
    canSelectRows: boolean;
    onResendInvite: (email: string) => void;
    onRevokeInvite: (email: string) => void;
    onDeleteRow: (row: OrganizationAudienceMember) => void;
  }

  let {
    headers,
    rows,
    allPageSelected,
    somePageSelected,
    onToggleSelectAll,
    isRowSelected,
    onToggleRow,
    inviteActionEmail,
    deletingMemberId,
    canDeleteMembers,
    canViewMemberDetail,
    canSelectRows,
    onResendInvite,
    onRevokeInvite,
    onDeleteRow
  }: Props = $props();

  function memberHref(row: OrganizationAudienceMember): string | null {
    if (!canViewMemberDetail) return null;

    if (!row.profileId) return null;

    return resolve(`${window.location.pathname}/${row.profileId}`, {});
  }
</script>

<div class="rounded-md border">
  <Table.Root>
    <Table.Header>
      <Table.Row>
        {#if canSelectRows}
          <Table.Head class="w-10">
            <Checkbox
              checked={allPageSelected}
              indeterminate={somePageSelected}
              onCheckedChange={onToggleSelectAll}
              aria-label={$t('audience.select_all')}
            />
          </Table.Head>
        {/if}
        {#each headers as header (header)}
          <Table.Head>{header.value}</Table.Head>
        {/each}
        <Table.Head class="w-12 text-right">
          <span class="sr-only">{$t('audience.invite.row_actions_aria')}</span>
        </Table.Head>
      </Table.Row>
    </Table.Header>
    <Table.Body>
      {#each rows as row (String(row.id))}
        <AudienceMemberRow
          {row}
          memberDetailHref={memberHref(row)}
          selected={isRowSelected(String(row.id))}
          selectable={canSelectRows}
          onToggleSelect={() => onToggleRow(String(row.id))}
          {inviteActionEmail}
          {deletingMemberId}
          {canDeleteMembers}
          {onResendInvite}
          {onRevokeInvite}
          onDelete={() => onDeleteRow(row)}
        />
      {/each}
    </Table.Body>
  </Table.Root>
</div>
