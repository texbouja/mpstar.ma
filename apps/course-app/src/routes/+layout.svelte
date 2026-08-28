<script lang="ts">
  import { Toaster } from '$lib/components/ui/sonner';
  import { Navigation } from '$lib/components/navigation';
  import { env } from '$env/dynamic/public';
  import posthog from 'posthog-js';

  import '../app.css';
  import { onMount } from 'svelte';

  let { children } = $props();

  // Analytics are off unless an operator supplies their own PostHog project.
  onMount(() => {
    const key = env.PUBLIC_POSTHOG_KEY?.trim();
    if (!key) return;

    posthog.init(key, {
      api_host: env.PUBLIC_POSTHOG_API_HOST?.trim() || 'https://eu.i.posthog.com',
      person_profiles: 'identified_only' // or 'always' to create profiles for anonymous users as well
    });
  });
</script>

<Toaster />

<Navigation />

{@render children()}
