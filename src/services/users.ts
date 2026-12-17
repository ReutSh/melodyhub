import type { User } from '../types';
import { delay } from './delay';
import { store } from './store';

export async function getUserById(userId: string): Promise<User | null> {
  await delay();
  const user = store.users.find((candidate) => candidate.id === userId);
  return user ? structuredClone(user) : null;
}

/** Every user, for the demo tools' user switcher. */
export function listUsers(): User[] {
  return structuredClone(store.users);
}
