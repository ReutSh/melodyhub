import { users } from '../mocks/users';
import type { User } from '../types';
import { delay } from './delay';

/** The fixed mock "current user" until auth arrives in Stage 2. */
export const CURRENT_USER_ID = 'u1';

export async function getUserById(userId: string): Promise<User | null> {
  await delay();
  const user = users.find((candidate) => candidate.id === userId);
  return user ? structuredClone(user) : null;
}

export async function getCurrentUser(): Promise<User> {
  const user = await getUserById(CURRENT_USER_ID);
  if (!user) {
    throw new Error(`Current user ${CURRENT_USER_ID} is missing from the mock data`);
  }
  return user;
}
