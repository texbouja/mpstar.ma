import './bootstrap';

import './workers/media';
import './workers/media-transcribe';
import './workers/emails';
import './workers/notifications';
import './workers/maintenance';
import './workers/mail-directory';
import './workers/agent-course-generation';

import { log } from './utils/logger';

log.info('all-workers-running', {
  workers: [
    'media',
    'media-transcribe',
    'emails',
    'notifications',
    'maintenance',
    'mail-directory',
    'agent-course-generation'
  ]
});
