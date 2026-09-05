import * as z from 'zod';

import { defineEmail } from '../send';
import { getDefaultTemplate } from '../templates';

/**
 * « Your account is open » — sent to a colleague's personal address when the
 * school opens their account and their mailbox for them.
 *
 * A **system email**: MPStar addressing someone about their MPStar account, so
 * no organization branding (prd rule: branding belongs to mail an organization
 * sends to its own students). It goes out from `noreply@`, and it says the one
 * thing that matters after the link: change this password.
 *
 * The password travels in it. That is deliberate and it is why the message
 * insists: the account is created by someone else, so its first password is
 * known to someone else, and it stops being a secret the moment the person
 * changes it. Saying so plainly is worth more than pretending otherwise.
 */
export const teamMemberCreatedEmail = defineEmail({
  id: 'teamMemberCreated',
  subject: 'Your MPStar account is open',
  schema: z.object({
    fullname: z.string().min(1),
    /** The address of the house, which is also the login. */
    email: z.string(),
    temporaryPassword: z.string().min(1),
    orgName: z.string().min(1),
    loginLink: z.string()
  }),
  render: (fields) => {
    const content = `Hello ${fields.fullname},
    <p>${fields.orgName} has opened an MPStar account for you, along with the mailbox that goes with it.</p>

    <p>
      <strong>Your address:</strong> ${fields.email}<br />
      <strong>Temporary password:</strong> ${fields.temporaryPassword}
    </p>

    <div>
      <a class="button" href="${fields.loginLink}">Sign in</a>
    </div>

    <p><strong>Please change this password on your first sign-in.</strong> It was chosen for you, so
    somebody else knows it; it protects nothing until you replace it. The same password opens your
    mailbox, on the web and in a mail application.</p>

    <p>PS: if you were not expecting this message, write to help@mpstar.ma.</p>
    `;

    return getDefaultTemplate(content);
  }
});
