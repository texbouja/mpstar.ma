import {
  ApiIcon,
  ChartColumnIcon,
  AttachmentIcon,
  CommunityIcon,
  CourseIcon,
  DashboardIcon,
  GoalIcon,
  HomeIcon,
  LandingPageIcon,
  PeopleIcon,
  SettingsIcon,
  SetupIcon,
  TagIcon
} from '@cio/ui/custom/moving-icons';

import type { AccountOrg } from '$features/app/types';
import BotIcon from '@lucide/svelte/icons/bot';
import CalculatorIcon from '@lucide/svelte/icons/calculator';
import CalendarDaysIcon from '@lucide/svelte/icons/calendar-days';
import CalendarRangeIcon from '@lucide/svelte/icons/calendar-range';
import BookOpenIcon from '@lucide/svelte/icons/book-open';
import ScaleIcon from '@lucide/svelte/icons/scale';
import UsersRoundIcon from '@lucide/svelte/icons/users-round';
import FileTextIcon from '@lucide/svelte/icons/file-text';
import GraduationCapIcon from '@lucide/svelte/icons/graduation-cap';
import type { Component } from 'svelte';
import { isActive } from '$lib/utils/functions/app';
import { instanceCapabilities } from '$features/app/capabilities.svelte';
import type { PlanLimitResource } from '@cio/utils/plans';

export interface NavItem {
  title: string;
  url: string;
  path: string; // Actual path (e.g., '/settings') for breadcrumb generation
  icon?: Component;
  isActive?: boolean;
  isExpanded?: boolean;
  /** When set, `isActive` for this item is determined by this regex on the pathname */
  matchPattern?: string;
  items?: NavItem[]; // for nested items like settings
  isPaid?: boolean; // Show upgrade indicator for free plan users
  /** True when this item's plan-limited resource has hit its cap (drives the upgrade indicator). */
  upgrade?: boolean;
  disabled?: boolean;
  // Metadata for breadcrumb generation
  useHashUrl?: boolean; // Use '#' as URL (for collapsible items like settings)
  nestedRoutes?: NestedRouteConfig[]; // Static nested routes (like community/ask, settings/customize-lms)
  supportsDynamicSegment?: boolean; // Supports dynamic segments (like [slug])
}

export interface NavItemConfig {
  titleKey: string;
  path: string;
  icon?: Component;
  requiresAdmin?: boolean;
  /**
   * Hidden unless the user is ADMIN or TUTOR — the same predicate
   * `orgTeamMemberMiddleware` applies. Set it on every item whose page is
   * backed by a team-member route, so a STAFF is never offered a link that
   * answers 403.
   */
  requiresOrgTeamMember?: boolean;
  /** Hidden unless the user holds one of the scolarité capabilities (ADMIN, STAFF or TUTOR). */
  requiresScolarite?: boolean;
  /**
   * Hidden unless the user holds AUDIENCE_MANAGE — the organization's students.
   * Wider than `requiresOrgTeamMember`: the scolarité holds it too.
   */
  requiresAudienceManage?: boolean;
  /**
   * Hidden unless the user holds CLASS_MANAGE — the classes, meaning the cohorts
   * bearing a niveau. Narrower than the cohorts entry, which stays with the
   * teaching team.
   */
  requiresClassManagement?: boolean;
  /** Hidden unless this deployment has an AI provider key configured. */
  requiresAiAssistant?: boolean;
  disableWhenNotAdmin?: boolean;
  items?: NavItemConfig[];
  useHashUrl?: boolean; // Use '#' as URL (for collapsible items like settings)
  nestedRoutes?: NestedRouteConfig[]; // Static nested routes
  supportsDynamicSegment?: boolean; // Supports dynamic segments (like [slug])
  matchPattern?: string | ((orgSlug: string) => string); // Regex pattern for route matching
  isPaid?: boolean; // Show upgrade indicator for free plan users
  /** Plan-limited resource this item represents; when that resource is at its cap, `upgrade` is set. */
  upgradeResource?: PlanLimitResource;
  group?: string | null; // Group label key for sidebar grouping
}

export interface NavGroup {
  labelKey: string | null;
  items: NavItem[];
}

export interface NestedRouteConfig {
  path: string; // Relative to parent (e.g., 'ask', 'customize-lms')
  titleKey: string; // Translation key or plain text
}

/**
 * What the sidebar needs to know about who is reading it. One named object
 * rather than a tail of positional booleans, so adding a role predicate does
 * not mean counting arguments at two call sites.
 */
export interface NavViewer {
  isOrgAdmin: boolean | null;
  isOrgTeamMember: boolean | null;
  canAccessScolarite: boolean;
  canManageAudience: boolean;
  canManageClasses: boolean;
}

/**
 * The one place an entry is admitted or refused. Both builders — the sidebar
 * and the breadcrumb trail — go through it, so the two can no longer disagree
 * about what a role is offered.
 */
function isVisibleToViewer(config: NavItemConfig, viewer: NavViewer): boolean {
  if (config.requiresAdmin && !viewer.isOrgAdmin && !config.disableWhenNotAdmin) return false;

  if (config.requiresOrgTeamMember && !viewer.isOrgTeamMember) return false;

  if (config.requiresScolarite && !viewer.canAccessScolarite) return false;

  if (config.requiresAudienceManage && !viewer.canManageAudience) return false;

  if (config.requiresClassManagement && !viewer.canManageClasses) return false;

  if (config.requiresAiAssistant && !instanceCapabilities.aiAssistantEnabled) return false;

  return true;
}

// Base navigation configuration structure
export const baseNavConfig: NavItemConfig[] = [
  {
    group: 'home',
    titleKey: 'org_navigation.home',
    path: '',
    icon: HomeIcon,
    matchPattern: '^/org/[^/]+/?$'
  },
  {
    group: 'home',
    titleKey: 'org_navigation.dashboard',
    path: '/dash',
    icon: DashboardIcon,
    matchPattern: '^/org/[^/]+/dash(/.*)?$'
  },
  {
    group: 'home',
    titleKey: 'org_navigation.stats',
    path: '/stats',
    icon: ChartColumnIcon,
    useHashUrl: true,
    matchPattern: '^/org/[^/]+/(analytics|compliance)(/.*)?$',
    items: [
      {
        titleKey: 'org_navigation.analytics',
        path: '/analytics',
        matchPattern: '^/org/[^/]+/analytics(/.*)?$'
      },
      {
        titleKey: 'org_navigation.compliance',
        path: '/compliance',
        requiresAdmin: true,
        matchPattern: '^/org/[^/]+/compliance(/.*)?$'
      }
    ]
  },
  {
    group: 'home',
    titleKey: 'org_navigation.setup',
    path: '/setup',
    icon: SetupIcon,
    requiresAdmin: true,
    matchPattern: '^/org/[^/]+/setup(/.*)?$'
  },
  {
    group: 'content',
    titleKey: 'org_navigation.exam_papers',
    path: '/sujets',
    icon: FileTextIcon,
    requiresOrgTeamMember: true,
    // The editor lives at /sujets/{examPaperId}; its crumb is the paper's title,
    // which only the page load knows.
    supportsDynamicSegment: true,
    matchPattern: '^/org/[^/]+/sujets(/.*)?$'
  },
  {
    group: 'content',
    titleKey: 'org_navigation.courses',
    path: '/courses',
    icon: CourseIcon,
    // The access matrix gives the scolarité nothing on a course, in either
    // direction. Its work lives under Scolarité and Cohortes.
    requiresOrgTeamMember: true,
    matchPattern: '^/org/[^/]+/courses(/.*)?$' // Matches nested routes
  },
  {
    group: 'content',
    titleKey: 'org_navigation.cohorts',
    path: '/cohorts',
    icon: GoalIcon,
    // A cohort exists to carry courses, which the access matrix closes to the
    // scolarité in both directions: it could list them and open none. Its own
    // object is the *class* — a cohort bearing a `niveau` — and the column that
    // tells the two apart arrives with scolarité lot 4, together with the
    // Classes screen. Until then there is nothing here to offer it.
    requiresOrgTeamMember: true,
    matchPattern: '^/org/[^/]+/cohorts(/.*)?$'
  },
  {
    group: 'content',
    titleKey: 'org_navigation.media',
    path: '/media',
    icon: AttachmentIcon,
    // The library holds the teaching team's material — videos, images, lesson
    // documents. Same reason as Courses above.
    requiresOrgTeamMember: true,
    matchPattern: '^/org/[^/]+/media(/.*)?$'
  },
  {
    group: 'content',
    titleKey: 'org_navigation.tags',
    path: '/tags',
    icon: TagIcon,
    requiresAdmin: true,
    matchPattern: '^/org/[^/]+/tags(/.*)?$'
  },
  {
    group: 'content',
    titleKey: 'org_navigation.widgets',
    path: '/widgets',
    icon: LandingPageIcon,
    requiresOrgTeamMember: true,
    matchPattern: '^(/org/[^/]+/widgets(/.*)?|/widgets/[^/]+(/.*)?)$'
  },
  {
    group: 'scolarite',
    titleKey: 'org_navigation.assessments',
    path: '/scolarite',
    icon: GraduationCapIcon,
    requiresScolarite: true,
    // The report grid lives at /scolarite/{assessmentId}; its crumb is the
    // assessment title, which only the page load knows.
    supportsDynamicSegment: true,
    nestedRoutes: [{ path: 'moyennes', titleKey: 'org_navigation.averages' }],
    // Everything under /scolarite except the averages, the terms, the subjects,
    // the coefficient grids, the classes and the timetable, which are sibling
    // entries below.
    matchPattern: '^/org/[^/]+/scolarite(?!/moyennes|/trimestres|/matieres|/grilles|/classes|/emploi-du-temps)(/.*)?$'
  },
  {
    group: 'scolarite',
    titleKey: 'org_navigation.averages',
    path: '/scolarite/moyennes',
    icon: CalculatorIcon,
    requiresScolarite: true,
    matchPattern: '^/org/[^/]+/scolarite/moyennes/?$'
  },
  {
    group: 'scolarite',
    titleKey: 'org_navigation.academic_terms',
    path: '/scolarite/trimestres',
    icon: CalendarRangeIcon,
    requiresScolarite: true,
    matchPattern: '^/org/[^/]+/scolarite/trimestres/?$'
  },
  {
    group: 'scolarite',
    titleKey: 'org_navigation.subjects',
    path: '/scolarite/matieres',
    icon: BookOpenIcon,
    requiresScolarite: true,
    matchPattern: '^/org/[^/]+/scolarite/matieres/?$'
  },
  {
    group: 'scolarite',
    titleKey: 'org_navigation.timetable',
    path: '/scolarite/emploi-du-temps',
    icon: CalendarDaysIcon,
    // Reading a timetable asks for no capability — a teacher sees his hours —
    // so the entry follows the section, and the API cuts what is answered.
    requiresScolarite: true,
    matchPattern: '^/org/[^/]+/scolarite/emploi-du-temps/?$'
  },
  {
    group: 'scolarite',
    titleKey: 'org_navigation.classes',
    path: '/scolarite/classes',
    icon: UsersRoundIcon,
    // Its own capability: the scolarité holds the classes, and only those. The
    // cohorts entry stays with the teaching team.
    requiresClassManagement: true,
    matchPattern: '^/org/[^/]+/scolarite/classes/?$'
  },
  {
    group: 'scolarite',
    titleKey: 'org_navigation.coefficient_grids',
    path: '/scolarite/grilles',
    icon: ScaleIcon,
    requiresScolarite: true,
    matchPattern: '^/org/[^/]+/scolarite/grilles/?$'
  },
  {
    group: 'people',
    titleKey: 'org_navigation.community',
    path: '/community',
    icon: CommunityIcon,
    supportsDynamicSegment: true, // Supports /community/[slug]
    matchPattern: '^/org/[^/]+/community(/.*)?$', // Matches nested routes
    nestedRoutes: [
      {
        path: 'ask',
        titleKey: 'Ask Question' // Could be translated
      }
    ]
  },
  {
    group: 'people',
    titleKey: 'org_navigation.audience',
    path: '/audience',
    icon: PeopleIcon,
    requiresAudienceManage: true,
    upgradeResource: 'students',
    matchPattern: '^/org/[^/]+/audience(/.*)?$' // Matches nested routes
  },
  {
    group: 'automation',
    titleKey: 'automation.tabs.mcp',
    path: '/mcp',
    icon: BotIcon,
    requiresAdmin: true,
    disableWhenNotAdmin: true,
    matchPattern: '^/org/[^/]+/mcp(/.*)?$'
  },
  {
    group: 'automation',
    titleKey: 'automation.tabs.api',
    path: '/api',
    icon: ApiIcon,
    requiresAdmin: true,
    disableWhenNotAdmin: true,
    matchPattern: '^/org/[^/]+/api(/.*)?$'
  },
  {
    titleKey: 'org_navigation.settings',
    path: '/settings',
    icon: SettingsIcon,
    useHashUrl: true, // Use '#' for collapsible parent
    matchPattern: '^/org/[^/]+/settings(/.*)?$', // Matches nested routes
    items: [
      {
        titleKey: 'settings.tabs.profile_tab',
        path: '/settings',
        matchPattern: '^/org/[^/]+/settings/?$'
      },
      {
        titleKey: 'settings.tabs.notifications_tab',
        path: '/settings/notifications',
        matchPattern: '^/org/[^/]+/settings/notifications/?$'
      },
      {
        titleKey: 'settings.tabs.organization_tab',
        // PUT /organization, the team invites and the link invite are all
        // orgAdmin: a TUTOR or a STAFF was offered a form that answers 403.
        requiresAdmin: true,
        path: '/settings/org',
        matchPattern: '^/org/[^/]+/settings/(org|customize-lms|teams)(/.*)?$',
        nestedRoutes: [
          {
            path: 'teams',
            titleKey: 'settings.organization.organization_profile.team.heading'
          },
          {
            path: 'customize-lms',
            titleKey: 'settings.tabs.customize_lms_tab'
          }
        ]
      },
      {
        titleKey: 'settings.tabs.landing_page_tab',
        // Saves through PUT /organization — orgAdmin.
        requiresAdmin: true,
        path: '/settings/landingpage'
      },
      {
        titleKey: 'settings.tabs.ai_credits_tab',
        path: '/settings/ai-credits',
        requiresAiAssistant: true
      },
      {
        titleKey: 'settings.tabs.ai_tutor_tab',
        path: '/settings/ai-tutor',
        requiresAiAssistant: true
      },
      {
        titleKey: 'settings.tabs.auth_tab',
        matchPattern: '^/org/[^/]+/settings/auth(/.*)?$',
        // SSO and token auth are orgAdmin end to end.
        requiresAdmin: true,
        path: '/settings/auth',
        isPaid: true
      }
    ],
    nestedRoutes: [
      {
        path: 'notifications',
        titleKey: 'settings.tabs.notifications_tab'
      },
      {
        path: 'ai-credits',
        titleKey: 'settings.tabs.ai_credits_tab'
      },
      {
        path: 'ai-tutor',
        titleKey: 'settings.tabs.ai_tutor_tab'
      },
      {
        path: 'customize-lms',
        titleKey: 'settings.tabs.customize_lms_tab'
      },
      {
        path: 'teams',
        titleKey: 'settings.tabs.teams_tab'
      },
      {
        path: 'auth',
        titleKey: 'settings.tabs.auth_tab'
      },
      {
        path: 'auth/sso',
        titleKey: 'settings.tabs.sso_tab'
      },
      {
        path: 'auth/token-auth',
        titleKey: 'settings.tabs.token_auth_tab'
      }
    ]
  }
];

/**
 * Builds one nav item from its config. Both builders share it, so the sidebar
 * and the breadcrumb trail can never label or match the same entry differently.
 */
function buildNavItem(
  config: NavItemConfig,
  viewer: NavViewer,
  currentOrgPath: string,
  currentOrg: AccountOrg,
  t: (key: string) => string,
  pathname: string,
  limitsReached: Partial<Record<PlanLimitResource, boolean>>
): NavItem {
  const url = config.path === '' ? currentOrgPath : `${currentOrgPath}${config.path}`;
  const fullPath = config.path === '' ? `/org/${currentOrg.siteName}` : `/org/${currentOrg.siteName}${config.path}`;
  const matchPattern =
    typeof config.matchPattern === 'function' ? config.matchPattern(currentOrg.siteName!) : config.matchPattern;
  const visibleSubConfigs = config.items?.filter((sub) => isVisibleToViewer(sub, viewer)) ?? [];

  const item: NavItem = {
    title: t(config.titleKey),
    url: config.useHashUrl ? '#' : url,
    path: config.path, // Store actual path for breadcrumb generation
    icon: config.icon,
    matchPattern,
    isActive: isActive(pathname, fullPath, matchPattern),
    isExpanded: config.items ? isActive(pathname, fullPath, matchPattern) : undefined,
    disabled: Boolean(config.disableWhenNotAdmin && !viewer.isOrgAdmin),
    useHashUrl: config.useHashUrl,
    nestedRoutes: config.nestedRoutes,
    supportsDynamicSegment: config.supportsDynamicSegment,
    isPaid: config.isPaid,
    upgrade: config.upgradeResource ? Boolean(limitsReached[config.upgradeResource]) : undefined
  };

  if (visibleSubConfigs.length > 0) {
    item.items = visibleSubConfigs.map((subConfig) => {
      const subMatchPattern =
        typeof subConfig.matchPattern === 'function'
          ? subConfig.matchPattern(currentOrg.siteName!)
          : subConfig.matchPattern;
      const subUrl = `${currentOrgPath}${subConfig.path}`;

      return {
        title: t(subConfig.titleKey),
        isActive: isActive(pathname, subUrl, subMatchPattern, true),
        url: subUrl,
        path: subConfig.path,
        matchPattern: subMatchPattern,
        isPaid: subConfig.isPaid,
        nestedRoutes: subConfig.nestedRoutes
      };
    });
  }

  return item;
}

/**
 * The entries this viewer is offered, in configuration order. A parent whose
 * every sub-entry is refused is refused with them — an expandable menu that
 * opens on nothing is worse than no menu.
 */
function getVisibleNavConfigs(viewer: NavViewer): NavItemConfig[] {
  return baseNavConfig.filter((config) => {
    if (!isVisibleToViewer(config, viewer)) return false;

    if (!config.items) return true;

    return config.items.some((sub) => isVisibleToViewer(sub, viewer));
  });
}

/**
 * Get navigation items based on organization context and permissions
 */
export function getOrgNavigationItems(
  currentOrgPath: string,
  currentOrg: AccountOrg,
  t: (key: string) => string,
  pagePathname: string,
  viewer: NavViewer
): NavItem[] {
  return getVisibleNavConfigs(viewer).map((config) =>
    buildNavItem(config, viewer, currentOrgPath, currentOrg, t, pagePathname, {})
  );
}

const GROUP_ORDER: Array<{ key: string | null; labelKey: string | null }> = [
  { key: 'home', labelKey: 'org_navigation.home' },
  { key: 'content', labelKey: 'org_navigation.content' },
  { key: 'scolarite', labelKey: 'org_navigation.scolarite' },
  { key: 'people', labelKey: 'org_navigation.people' },
  { key: 'automation', labelKey: 'org_navigation.automation' },
  { key: null, labelKey: null }
];

/**
 * Get navigation items grouped for the sidebar
 */
export function getOrgNavigationGroups(
  currentOrgPath: string,
  currentOrg: AccountOrg,
  t: (key: string) => string,
  pagePathname: string,
  viewer: NavViewer,
  limitsReached: Partial<Record<PlanLimitResource, boolean>> = {}
): NavGroup[] {
  const pathnameOnly = pagePathname.split('?')[0];
  const groupedMap = new Map<string | null, NavItem[]>();

  for (const groupDef of GROUP_ORDER) {
    groupedMap.set(groupDef.key, []);
  }

  for (const config of getVisibleNavConfigs(viewer)) {
    const item = buildNavItem(config, viewer, currentOrgPath, currentOrg, t, pathnameOnly, limitsReached);
    const groupKey = config.group !== undefined ? config.group : null;
    const bucket = groupedMap.get(groupKey) ?? groupedMap.get(null)!;

    bucket.push(item);
  }

  return GROUP_ORDER.filter(({ key }) => (groupedMap.get(key) ?? []).length > 0).map(({ key, labelKey }) => ({
    labelKey,
    items: groupedMap.get(key) ?? []
  }));
}
