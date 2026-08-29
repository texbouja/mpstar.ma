import { LANGUAGES } from '$lib/utils/constants/translation';

export const ONBOARDING_STEPS = {
  ORG_SETUP: 1,
  USER_METADATA: 2
} as const;

/**
 * The onboarding language list is the interface language list — it used to be a
 * second copy of it, and the two drifted apart. Import, never restate.
 */
export const DROPDOWN_ITEMS = LANGUAGES;

export const GOALS = [
  {
    label: 'onboarding.employees',
    value: 'employees'
  },
  {
    label: 'onboarding.customers',
    value: 'customers'
  },
  {
    label: 'onboarding.expanding',
    value: 'expanding-platform'
  }
];

export const SOURCES = [
  {
    label: 'onboarding.articles',
    value: 'articles'
  },
  {
    label: 'onboarding.search',
    value: 'search-engine'
  },
  {
    label: 'onboarding.social',
    value: 'social-media'
  },
  {
    label: 'onboarding.friends',
    value: 'friends-family'
  }
];
