<script lang="ts">
  import { profile } from '$lib/utils/store/user';
  import { courseApi } from '$features/course/api';
  import { isStudentExperience } from '$lib/utils/store/app';
  import { ROLE } from '@cio/utils/constants';

  interface Props {
    allowedRoles?: number[];
    onDenied?: () => void;
    // Since orgAdmin can see all, we need a way to show the content only to students
    onlyStudent?: boolean;
    /**
     * What the wrapped commands do to the course. Editing content is reserved
     * to the course's team, while administering it — composing the team,
     * inviting, moderating — is also the organization admin's job. Default
     * 'edit', the stricter of the two.
     */
    gate?: 'edit' | 'administer';
    children?: import('svelte').Snippet;
  }

  let { allowedRoles = [], onDenied = () => {}, onlyStudent = false, gate = 'edit', children }: Props = $props();

  const userRole: number | null = $derived.by(() => {
    // In the student experience everyone is treated as a student, so a teacher
    // previews exactly what a student sees — no matter their real course role.
    if ($isStudentExperience) return ROLE.STUDENT;

    const user = courseApi.group.people.find((person) => person.profileId === $profile.id);
    return user ? Number(user.roleId) : null;
  });

  const show = $derived.by(() => {
    // No org-admin bypass while in the student experience — treat the viewer as a student.
    if (onlyStudent || $isStudentExperience) {
      return isAllowed(userRole);
    }

    // The bypass is no longer "is an org admin" but what the API says this
    // viewer may do on this course: an admin administers every course and
    // edits none of them. Showing a command that would answer 403 is worse
    // than not showing it. See prd/espace-de-cours/README.md § Décision 3.
    const bypass = gate === 'administer' ? courseApi.viewer.canAdminister : courseApi.viewer.canEdit;

    return isAllowed(userRole) || bypass;
  });

  function isAllowed(userRole: number | null) {
    if (userRole === null) return false;
    return allowedRoles.includes(userRole);
  }

  $effect(() => {
    const determined = $isStudentExperience || userRole !== null;
    if (determined && !show) {
      onDenied();
    }
  });
</script>

{#if show}
  {@render children?.()}
{/if}
