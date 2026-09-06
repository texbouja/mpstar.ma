<script lang="ts">
  /**
   * Une ligne de l'équipe.
   *
   * **Ce qu'on montre dépend du rôle**, parce que les questions ne sont pas les
   * mêmes : d'un enseignant on veut savoir ce qu'il enseigne et où, d'un membre
   * de la scolarité seulement comment le joindre. Afficher les mêmes colonnes
   * partout obligeait à laisser vides celles qui ne s'appliquent pas, et à
   * répéter « Tuteur » sur trente-trois lignes rangées sous le titre
   * « Enseignants ».
   *
   * Les actions sont des icônes, avec leur nom au survol : en toutes lettres,
   * trois boutons par ligne poussaient le nom du collègue hors de l'écran sur un
   * téléphone — ce que la capture montrait.
   */
  import { Badge } from '@cio/ui/base/badge';
  import { IconButton } from '@cio/ui/custom/icon-button';
  import KeyRoundIcon from '@lucide/svelte/icons/key-round';
  import PencilIcon from '@lucide/svelte/icons/pencil';
  import ShieldIcon from '@lucide/svelte/icons/shield';
  import SendIcon from '@lucide/svelte/icons/send';
  import Trash2Icon from '@lucide/svelte/icons/trash-2';
  import UserRoundCheckIcon from '@lucide/svelte/icons/user-round-check';
  import UserRoundXIcon from '@lucide/svelte/icons/user-round-x';

  import { t } from '$lib/utils/functions/translations';
  import type { OrganizationTeamMembers } from '$features/org/utils/types';

  interface Props {
    member: OrganizationTeamMembers[number];
    /** Vrai pour un enseignant : lui seul porte des matières et des classes. */
    showsTeaching: boolean;
    subjects: string[];
    classes: string[];
    canInvite: boolean;
    /** Faux sur sa propre ligne : on ne se désactive pas soi-même. */
    canAct: boolean;
    /**
     * Compte de dernier recours : ni suppression ni fermeture depuis l'écran.
     * La protection vit dans l'environnement du serveur, pas en base — la lever
     * demande d'entrer sur la machine.
     */
    isProtected: boolean;
    busy: boolean;
    isSelf: boolean;
    onEdit: () => void;
    onInvite: () => void;
    onRegenerate: () => void;
    onToggleActive: () => void;
    onRemove: () => void;
  }

  let {
    member,
    showsTeaching,
    subjects,
    classes,
    canInvite,
    canAct,
    isProtected,
    busy,
    isSelf,
    onEdit,
    onInvite,
    onRegenerate,
    onToggleActive,
    onRemove
  }: Props = $props();

  /** L'adresse du dehors n'est montrée que si elle en est vraiment une. */
  const outsideEmail = $derived(
    member.contactEmail && member.contactEmail !== member.email ? member.contactEmail : null
  );
</script>

<div
  class="grid grid-cols-1 gap-3 border-b py-3 last:border-b-0 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto] sm:items-start"
>
  <!-- L'identité : trois lignes dans une seule colonne, parce qu'on la lit d'un
       bloc — le nom, l'adresse de la maison, celle du dehors. -->
  <div class="min-w-0">
    <p class="truncate text-sm font-medium">{member.fullname || member.email}</p>
    <p class="ui:text-muted-foreground truncate text-xs">{member.email}</p>
    {#if outsideEmail}
      <p class="ui:text-muted-foreground truncate text-xs">{outsideEmail}</p>
    {:else}
      <p class="text-xs text-amber-600 dark:text-amber-400">
        {$t('course.navItem.people.teams.no_outside_address')}
      </p>
    {/if}
    <div class="mt-1 flex flex-wrap items-center gap-1">
      {#if member.active === false}
        <Badge variant="outline" class="bg-red-100 text-xs text-red-700 dark:bg-red-900 dark:text-red-100">
          {$t('course.navItem.people.teams.status.deactivated')}
        </Badge>
      {/if}
      {#if isSelf}
        <Badge variant="outline" class="text-xs">{$t('course.navItem.people.teams.you')}</Badge>
      {/if}
    </div>
  </div>

  <!-- Ce qu'il enseigne et où. Absent pour la scolarité et l'administration :
       la colonne resterait vide, et une colonne vide se lit comme un oubli. -->
  {#if showsTeaching}
    <div class="flex min-w-0 flex-wrap gap-1">
      {#each subjects as subject (subject)}
        <Badge variant="outline" class="text-xs">{subject}</Badge>
      {/each}
      {#each classes as held (held)}
        <Badge variant="secondary" class="text-xs">{held}</Badge>
      {/each}
    </div>
  {:else}
    <div></div>
  {/if}

  <div class="flex shrink-0 flex-wrap items-center gap-1">
    <IconButton tooltip={$t('course.navItem.people.teams.create.edit')} onclick={onEdit} disabled={busy}>
      <PencilIcon size={16} />
    </IconButton>

    {#if canInvite}
      <IconButton tooltip={$t('course.navItem.people.teams.invite')} onclick={onInvite} disabled={busy}>
        <SendIcon size={16} />
      </IconButton>
    {/if}

    {#if canAct}
      <!--
        La clé reste offerte même sur un compte protégé, et c'est délibéré : la
        protection interdit de le supprimer, de le fermer ou de le rétrograder —
        pas de lui rendre la main. La lui refuser ferait du compte de dernier
        recours un compte perdu au premier mot de passe égaré.
      -->
      <IconButton
        tooltip={$t('course.navItem.people.teams.password.regenerate')}
        onclick={onRegenerate}
        disabled={busy}
      >
        <KeyRoundIcon size={16} />
      </IconButton>

      {#if !isProtected}
        <IconButton
          tooltip={member.active === false
            ? $t('course.navItem.people.teams.status.reactivate')
            : $t('course.navItem.people.teams.status.deactivate')}
          onclick={onToggleActive}
          disabled={busy}
        >
          {#if member.active === false}
            <UserRoundCheckIcon size={16} />
          {:else}
            <UserRoundXIcon size={16} />
          {/if}
        </IconButton>

        <IconButton tooltip={$t('course.navItem.people.teams.remove')} onclick={onRemove} disabled={busy}>
          <Trash2Icon size={16} class="text-red-500" />
        </IconButton>
      {:else}
        <ShieldIcon
          size={16}
          class="ui:text-muted-foreground"
          aria-label={$t('course.navItem.people.teams.protected')}
        />
      {/if}
    {/if}
  </div>
</div>
