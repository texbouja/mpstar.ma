import FileSymlinkIcon from '@lucide/svelte/icons/file-symlink';
import HardDriveIcon from '@lucide/svelte/icons/hard-drive';
import LibraryIcon from '@lucide/svelte/icons/library';
import VideoIcon from '@lucide/svelte/icons/video';
import YoutubeIcon from '@lucide/svelte/icons/youtube';

/**
 * Tab values, named so neither the list below nor the modal repeats a bare
 * number. `UPLOAD` is the one the instance can withhold — see
 * `instanceCapabilities.allowVideoUpload`.
 */
export const VIDEO_TAB = {
  YOUTUBE: 1,
  EMBED_LINK: 2,
  UPLOAD: 3,
  LIBRARY: 4,
  GOOGLE_DRIVE: 5
} as const;

export const videoTabs = [
  {
    value: VIDEO_TAB.YOUTUBE,
    title: 'course.navItem.lessons.materials.tabs.video.add_video.youtube_link',
    icon: YoutubeIcon
  },
  {
    value: VIDEO_TAB.EMBED_LINK,
    title: 'course.navItem.lessons.materials.tabs.video.embed_link',
    icon: FileSymlinkIcon
  },
  {
    value: VIDEO_TAB.UPLOAD,
    title: 'course.navItem.lessons.materials.tabs.video.upload',
    icon: VideoIcon
  },
  {
    value: VIDEO_TAB.LIBRARY,
    title: 'course.navItem.lessons.materials.tabs.video.library',
    icon: LibraryIcon
  },
  {
    value: VIDEO_TAB.GOOGLE_DRIVE,
    title: 'course.navItem.lessons.materials.tabs.video.google_drive',
    icon: HardDriveIcon
  }
];
