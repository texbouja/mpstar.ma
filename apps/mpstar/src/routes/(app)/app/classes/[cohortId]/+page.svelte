<script lang="ts">
  import { Button } from '@cio/ui/base/button';
  import { Input } from '@cio/ui/base/input';
  import { Label } from '@cio/ui/base/label';
  import { roleLabel, t } from '$lib/i18n';

  let { data, form } = $props();

  const teachers = $derived(data.members.filter((member) => member.roleId !== 3));
  const students = $derived(data.members.filter((member) => member.roleId === 3));
</script>

<svelte:head><title>{data.cohort.name} · {t.siteName}</title></svelte:head>

<div class="page">
  <div>
    <a href="/app/classes">← {t.backToClasses}</a>
    <h1 style="margin-top:0.75rem">{data.cohort.name}</h1>
    {#if data.cohort.description}<p class="lead">{data.cohort.description}</p>{/if}
  </div>

  <div class="layout">
    <div class="stack">
      {#if data.canManage}
        <form class="panel" method="POST" action="?/addMember">
          <h2>{t.addPerson}</h2>
          {#if form?.memberInvalid}<p class="error">{t.memberInvalid}</p>
          {:else if form?.memberFailed}<p class="error">{t.memberFailed}</p>
          {:else if form?.memberAdded}<p class="ok">{t.memberAdded}</p>{/if}

          <div class="field">
            <Label for="email">{t.email}</Label>
            <Input id="email" name="email" type="email" required />
          </div>

          <div class="field">
            <Label for="roleId">{t.role}</Label>
            <select id="roleId" name="roleId">
              <option value="2">{t.roleTutor}</option>
              <option value="3" selected>{t.roleStudent}</option>
            </select>
          </div>

          <Button type="submit">{t.add}</Button>
        </form>

        <form class="panel" method="POST" action="?/createCourse">
          <h2>{t.newCourse}</h2>
          {#if form?.courseTitleMissing}<p class="error">{t.courseTitleRequired}</p>
          {:else if form?.courseCreateFailed}<p class="error">{t.courseCreateFailed}</p>
          {:else if form?.courseCreatedNotAttached}<p class="error">{t.courseCreatedNotAttached}</p>
          {:else if form?.courseCreated}<p class="ok">{t.courseCreated}</p>{/if}

          <div class="field">
            <Label for="title">{t.courseTitle}</Label>
            <Input id="title" name="title" placeholder="Mathématiques — MPSI-1" required />
          </div>

          <div class="field">
            <Label for="courseDescription">{t.classDescription}</Label>
            <Input id="courseDescription" name="description" />
          </div>

          <Button type="submit">{t.createCourse2}</Button>
        </form>

        <form class="panel" method="POST" action="?/attachCourse">
          <h2>{t.attachCourse}</h2>
          {#if form?.courseFailed}<p class="error">{t.courseFailed}</p>
          {:else if form?.courseAttached}<p class="ok">{t.courseAttached}</p>{/if}

          {#if data.availableCourses.length === 0}
            <p class="muted">{t.noCourseAvailable}</p>
          {:else}
            <div class="field">
              <Label for="courseId">{t.course}</Label>
              <select id="courseId" name="courseId">
                {#each data.availableCourses as course (course.id)}
                  <option value={course.id}>{course.title}</option>
                {/each}
              </select>
            </div>
            <Button type="submit">{t.attach}</Button>
          {/if}
        </form>
      {/if}
    </div>

    <div class="stack">
      <section class="panel">
        <h2>{t.teachers} <span class="count">{teachers.length}</span></h2>
        {#if teachers.length === 0}
          <p class="muted">{t.noTeacher}</p>
        {:else}
          <ul class="people">
            {#each teachers as member (member.id)}
              <li>{member.profile?.fullname ?? member.email}<span class="chip">{roleLabel(member.roleId)}</span></li>
            {/each}
          </ul>
        {/if}
      </section>

      <section class="panel">
        <h2>{t.students} <span class="count">{students.length}</span></h2>
        {#if students.length === 0}
          <p class="muted">{t.noStudent}</p>
        {:else}
          <ul class="people">
            {#each students as member (member.id)}
              <li>{member.profile?.fullname ?? member.email}</li>
            {/each}
          </ul>
        {/if}
      </section>

      <section class="panel">
        <h2>{t.attachedCourses} <span class="count">{data.courses.length}</span></h2>
        {#if data.courses.length === 0}
          <p class="muted">{t.noCourses}</p>
        {:else}
          <ul class="people">
            {#each data.courses as entry (entry.id)}
              <li>{entry.course.title}</li>
            {/each}
          </ul>
        {/if}
      </section>
    </div>
  </div>
</div>
