import { redirect } from '@sveltejs/kit';

/** The library is the only public surface today; send the root straight to it. */
export const load = () => {
  redirect(307, '/sujets');
};
