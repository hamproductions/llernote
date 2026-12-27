import { createDirect } from '~/lib/personal-sync/direct';
import { collections } from './collections';

export const ACCOUNT_URL = 'https://personal.ham-san.net/account/';

export const account = createDirect({
  app: 'llernote',
  publicUrl: 'https://hamproductions.github.io/llernote/',
  collections
});

let opening: Promise<boolean> | undefined;

/** Runs before the first page reads anything. Ends without an answer when the browser leaves to connect. */
export const openPersonal = async () => {
  opening ??= account.open().catch(() => false);
  if (await opening) await new Promise(() => {});
};
