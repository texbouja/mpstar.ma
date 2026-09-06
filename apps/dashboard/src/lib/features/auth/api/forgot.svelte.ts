import { BaseApiWithErrors } from '$lib/utils/services/api';
import type { TForgotPasswordForm } from '../utils/types';
import { classroomio } from '$lib/utils/services/api';
import { forgotPasswordValidation } from '../utils/validation';
import { snackbar } from '$features/ui/snackbar/store';

export class ForgotApi extends BaseApiWithErrors {
  async submit(fields: TForgotPasswordForm) {
    const errors = forgotPasswordValidation(fields);
    if (errors) {
      this.errors = errors;
      return;
    }

    try {
      this.isLoading = true;
      this.errors = {};
      this.success = false;

      // Notre route et non `authClient.requestPasswordReset` : celle de Better
      // Auth ne prend qu'une adresse, et c'est la seconde qui porte la garde.
      // Elle répond toujours la même chose — dire si le compte existe
      // renseignerait un inconnu — donc il n'y a rien à interpréter ici.
      await classroomio.account.password.forgot.$post({
        json: { email: fields.email, contactEmail: fields.contactEmail }
      });

      this.success = true;
    } catch (error) {
      console.error(error);
      snackbar.error('snackbar.something');
    } finally {
      this.isLoading = false;
    }
  }
}

export const forgotApi = new ForgotApi();
