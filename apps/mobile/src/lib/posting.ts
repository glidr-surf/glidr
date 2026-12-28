import { RequestError } from '@glidr/data';

export function postingProblem(error: unknown): string {
  return error instanceof RequestError && error.code === 'P0001'
    ? 'Glidr couldn’t accept that text. Check the community rules, edit the wording and try again.'
    : 'That didn’t go through. Check your connection and try again.';
}
