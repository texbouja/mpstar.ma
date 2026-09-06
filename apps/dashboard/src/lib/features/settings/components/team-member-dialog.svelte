<script lang="ts">
  /**
   * Une seule modale pour ouvrir un compte et pour le corriger.
   *
   * Les deux gestes posent presque les mêmes questions — un nom, un rôle, des
   * matières — et les séparer en deux formulaires aurait fait diverger leur
   * libellé et leur validation. Ce qui les distingue tient en deux champs :
   * l'adresse et le courriel personnel, qui n'existent qu'à la création.
   *
   * L'adresse de la maison est **définitive**. Elle est l'identifiant de
   * connexion et la boîte aux lettres ; la changer laisserait une boîte
   * orpheline sous l'ancien nom. En correction elle est donc montrée, pas
   * offerte.
   */
  import * as Dialog from '@cio/ui/base/dialog';
  import * as Field from '@cio/ui/base/field';
  import * as Select from '@cio/ui/base/select';
  import { Button } from '@cio/ui/base/button';
  import { Checkbox } from '@cio/ui/base/checkbox';
  import { Input } from '@cio/ui/base/input';

  import { orgApi } from '$features/org/api/org.svelte';
  import { t } from '$lib/utils/functions/translations';
  import { ORG_TEAM_INVITE_ROLES, ROLE } from '@cio/utils/constants';
  import { ROLE_LABEL } from '$lib/utils/constants/roles';
  import type { OrganizationTeamMembers } from '$features/org/utils/types';

  /** Le nom court sert d'étiquette, le nom complet d'infobulle. */
  type Subject = { id: string; name: string; shortName?: string };

  interface Props {
    open: boolean;
    /** Les classes de l'établissement, pour dire lesquelles ce membre tient. */
    classes: { id: string; name: string }[];
    /** Ce qu'il tient déjà — couples classe + matière. */
    memberClasses: { cohortId: string; subjectId: string }[];
    /** Le membre à corriger, ou `null` pour en ouvrir un nouveau. */
    member: OrganizationTeamMembers[number] | null;
    subjects: Subject[];
    /** Les matières déjà enseignées par ce membre, à la réouverture. */
    memberSubjectIds: string[];
    mailDomain: string;
    onOpenChange: (open: boolean) => void;
  }

  let { open, member, subjects, memberSubjectIds, classes, memberClasses, mailDomain, onOpenChange }: Props = $props();

  const isEdit = $derived(member !== null);
  /** Le rôle choisi dans le formulaire, et non celui enregistré : la question des matières suit le choix en cours. */
  const isTeacher = $derived(parseInt(fields.roleId) === ROLE.TUTOR);

  /**
   * Les champs partent des valeurs enregistrées, **à la construction**.
   *
   * Ils étaient auparavant remplis dans `onOpenChange` — que le dialogue
   * n'appelle que lorsqu'il s'ouvre de lui-même, jamais quand le parent pose
   * `open`. La modale d'édition s'ouvrait donc vide, et corriger une faute dans
   * un nom obligeait à ressaisir le rôle et les matières. Le parent ne monte ce
   * composant que pendant qu'il est ouvert : chaque ouverture est une
   * construction, et il n'y a rien à synchroniser.
   */
  const fields = $state({
    fullname: member?.fullname ?? '',
    localPart: '',
    roleId: (member?.roleId ?? ROLE.TUTOR).toString(),
    contactEmail: member?.contactEmail ?? ''
  });
  let selectedSubjects = $state<string[]>([...memberSubjectIds]);
  /**
   * Ce que ce membre tient, couple par couple.
   *
   * Une clé `cohortId:subjectId` plutôt que deux listes croisées : « il enseigne
   * les maths en MPSI-1 » est un fait unique, et le représenter par deux
   * ensembles séparés autoriserait « les maths » et « MPSI-2 » à se combiner en
   * une affectation que personne n'a demandée.
   */
  let selectedClasses = $state<string[]>(memberClasses.map((pair) => `${pair.cohortId}:${pair.subjectId}`));
  /**
   * L'adresse ouverte et son mot de passe, montrés **une fois**.
   *
   * Le mot de passe est tiré au hasard et la base n'en garde qu'une empreinte :
   * cet instant est le seul où il est lisible. C'est ce qui rend la remise en
   * main propre possible pour qui n'a pas d'adresse du dehors.
   */
  let created = $state<{ email: string; password: string } | null>(null);

  const canSubmit = $derived(fields.fullname.trim().length > 1 && (isEdit || fields.localPart.trim().length > 1));

  function classKey(cohortId: string, subjectId: string) {
    return `${cohortId}:${subjectId}`;
  }

  function toggleClass(cohortId: string, subjectId: string, checked: boolean) {
    const key = classKey(cohortId, subjectId);

    selectedClasses = checked ? [...selectedClasses, key] : selectedClasses.filter((entry) => entry !== key);
  }

  function toggleSubject(subjectId: string, checked: boolean) {
    selectedSubjects = checked ? [...selectedSubjects, subjectId] : selectedSubjects.filter((id) => id !== subjectId);
  }

  async function submit() {
    const roleId = parseInt(fields.roleId);

    if (member) {
      const saved = await orgApi.updateTeamMember(member.profileId ?? '', {
        fullname: fields.fullname.trim(),
        contactEmail: fields.contactEmail.trim(),
        roleId,
        subjectIds: selectedSubjects
      });

      if (saved && member.profileId) {
        await orgApi.setTeamMemberClasses(
          member.profileId,
          selectedClasses.map((entry) => {
            const [cohortId, subjectId] = entry.split(':');

            return { cohortId, subjectId };
          })
        );
      }

      if (saved) onOpenChange(false);

      return;
    }

    const opened = await orgApi.createTeamMember({
      fullname: fields.fullname.trim(),
      localPart: fields.localPart.trim().toLowerCase(),
      roleId,
      contactEmail: fields.contactEmail.trim(),
      subjectIds: selectedSubjects
    });

    if (opened) {
      created = { email: opened.email, password: opened.password };
      fields.fullname = '';
      fields.localPart = '';
      fields.contactEmail = '';
      selectedSubjects = [];
    }
  }
</script>

<Dialog.Root {open} {onOpenChange}>
  <Dialog.Content class="ui:max-w-2xl max-h-[90vh] overflow-y-auto">
    <Dialog.Header>
      <Dialog.Title>
        {isEdit
          ? $t('course.navItem.people.teams.create.edit_heading')
          : $t('course.navItem.people.teams.create.heading')}
      </Dialog.Title>
      <Dialog.Description>
        {isEdit
          ? $t('course.navItem.people.teams.create.edit_description')
          : $t('course.navItem.people.teams.create.description')}
      </Dialog.Description>
    </Dialog.Header>

    <Field.Group>
      <Field.Field>
        <Field.Label for="member-fullname">{$t('course.navItem.people.teams.create.fullname')}</Field.Label>
        <Input id="member-fullname" bind:value={fields.fullname} />
        {#if orgApi.errors.fullname}
          <Field.Error>{orgApi.errors.fullname}</Field.Error>
        {/if}
      </Field.Field>

      <Field.Field>
        <Field.Label for="member-local">{$t('course.navItem.people.teams.create.address')}</Field.Label>
        {#if isEdit}
          <!-- Montrée, pas offerte : voir l'en-tête de ce fichier. -->
          <Input id="member-local" value={member?.email ?? ''} readonly disabled />
          <Field.Description>{$t('course.navItem.people.teams.create.address_final')}</Field.Description>
        {:else}
          <div class="flex items-center gap-2">
            <Input id="member-local" bind:value={fields.localPart} class="min-w-0" />
            <span class="ui:text-muted-foreground text-sm whitespace-nowrap">@{mailDomain}</span>
          </div>
          {#if orgApi.errors.localPart}
            <Field.Error>{orgApi.errors.localPart}</Field.Error>
          {/if}
        {/if}
      </Field.Field>

      <!--
        Le libellé sur la ligne du champ, parce que le champ est étroit : empilé,
        « Rôle » occupait une ligne entière pour trois lettres, et la fiche
        dépassait l'écran avant d'arriver aux classes.
      -->
      <Field.Field orientation="horizontal">
        <Field.Label for="member-role">{$t('course.navItem.people.teams.role')}</Field.Label>
        <Select.Root type="single" bind:value={fields.roleId}>
          <Select.Trigger id="member-role" class="ui:w-56">
            {$t(ROLE_LABEL[parseInt(fields.roleId)])}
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
        <Input id="member-contact" type="email" bind:value={fields.contactEmail} />
        <Field.Description>
          {isEdit
            ? $t('course.navItem.people.teams.create.contact_help_edit')
            : $t('course.navItem.people.teams.create.contact_help')}
        </Field.Description>
      </Field.Field>

      <!--
        La matière, demandée ici parce que c'est le moment où on la connaît —
        rien d'autre dans l'application ne disait qui enseigne quoi.

        **Seulement pour un enseignant** : la scolarité et l'administration n'en
        portent pas, et leur poser la question suggérerait qu'elles le devraient.

        Les noms raccourcis sur une grille : en toutes lettres et à la file,
        « Culture arabe et traduction » à côté de « Chimie » donnait des colonnes
        qui dansaient d'une ligne à l'autre, illisibles.
      -->
      {#if isTeacher}
        <Field.Field>
          <Field.Label>{$t('course.navItem.people.teams.create.subjects')}</Field.Label>
          {#if subjects.length === 0}
            <Field.Description>{$t('course.navItem.people.teams.create.no_subject')}</Field.Description>
          {:else}
            <div class="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
              {#each subjects as subject (subject.id)}
                <label class="flex items-center gap-2 text-sm" title={subject.name}>
                  <Checkbox
                    checked={selectedSubjects.includes(subject.id)}
                    onCheckedChange={(checked) => toggleSubject(subject.id, checked === true)}
                  />
                  <span class="truncate">{subject.shortName || subject.name}</span>
                </label>
              {/each}
            </div>
          {/if}
        </Field.Field>
      {/if}

      <!--
        Les classes tenues, matière par matière. **La fiche fait foi** : c'est
        d'ici que l'emploi du temps saura quels professeurs proposer sur une
        séance de maths en MPSI-1. Rien ne s'affiche tant qu'aucune matière n'est
        cochée — la question « dans quelles classes ? » n'a pas de sens avant.
      -->
      {#if isEdit && isTeacher && selectedSubjects.length > 0 && classes.length > 0}
        <Field.Field>
          <Field.Label>{$t('course.navItem.people.teams.create.classes')}</Field.Label>
          <div class="space-y-3">
            {#each subjects.filter((subject) => selectedSubjects.includes(subject.id)) as subject (subject.id)}
              <div>
                <p class="ui:text-muted-foreground text-xs">{subject.name}</p>
                <div class="mt-1 flex flex-wrap gap-3">
                  {#each classes as klass (klass.id)}
                    <label class="flex items-center gap-2 text-sm">
                      <Checkbox
                        checked={selectedClasses.includes(classKey(klass.id, subject.id))}
                        onCheckedChange={(checked) => toggleClass(klass.id, subject.id, checked === true)}
                      />
                      {klass.name}
                    </label>
                  {/each}
                </div>
              </div>
            {/each}
          </div>
        </Field.Field>
      {/if}

      {#if !isEdit}
        <Field.Description>{$t('course.navItem.people.teams.create.password_notice')}</Field.Description>
      {/if}

      {#if created}
        <div class="rounded-md border p-3">
          <p class="ui:text-primary text-sm font-medium">
            {$t('course.navItem.people.teams.create.done', { email: created.email })}
          </p>
          <p class="mt-2 font-mono text-lg font-semibold">{created.password}</p>
          <p class="ui:text-muted-foreground mt-1 text-sm">
            {$t('course.navItem.people.teams.password.issued_once')}
          </p>
        </div>
      {/if}
    </Field.Group>

    <Dialog.Footer>
      <Button variant="secondary" onclick={() => onOpenChange(false)}>
        {$t('course.navItem.people.teams.create.close')}
      </Button>
      <Button onclick={submit} loading={orgApi.isLoading} disabled={!canSubmit || orgApi.isLoading}>
        {isEdit ? $t('course.navItem.people.teams.create.save') : $t('course.navItem.people.teams.create.submit')}
      </Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>
