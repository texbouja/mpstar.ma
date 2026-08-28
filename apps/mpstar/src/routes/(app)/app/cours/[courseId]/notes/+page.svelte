<script lang="ts">
  import { t } from '$lib/i18n';

  let { data } = $props();

  /** A missing cell means "not handed in", which reads better than a zero. */
  function markFor(studentId: string, exerciseId: string): string {
    const value = data.marks?.[studentId]?.[exerciseId];

    return value === undefined || value === null ? '—' : String(value);
  }

  function studentName(student: { email?: string | null; profile?: { fullname?: string | null } | null }): string {
    return student.profile?.fullname || student.email || t.unknownStudent;
  }
</script>

<svelte:head><title>{t.gradebook} · {t.siteName}</title></svelte:head>

<div class="page">
  <div>
    <a href="/app/cours/{data.courseId}">← {t.backToCourse}</a>
    <h1 style="margin-top:0.75rem">{t.gradebook}</h1>
    <p class="lead">{t.gradebookLead}</p>
  </div>

  {#if data.students.length === 0}
    <div class="panel empty"><strong>{t.noStudent}</strong>{t.noStudentHint}</div>
  {:else if data.exercises.length === 0}
    <div class="panel empty"><strong>{t.noExerciseYet}</strong>{t.noExerciseYetHint}</div>
  {:else}
    <div class="scroll-x panel">
      <table class="gradebook">
        <thead>
          <tr>
            <th>{t.students}</th>
            {#each data.exercises as exercise (exercise.id)}
              <th>{exercise.title}<span class="over">/ {exercise.points}</span></th>
            {/each}
          </tr>
        </thead>
        <tbody>
          {#each data.students as student (student.id)}
            <tr>
              <td class="name">{studentName(student)}</td>
              {#each data.exercises as exercise (exercise.id)}
                <td class="mark">{markFor(student.id, exercise.id)}</td>
              {/each}
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  {/if}
</div>
