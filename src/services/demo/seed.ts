import { buildComments } from '../../mocks/comments';
import { buildConnections } from '../../mocks/connections';
import { buildMessaging } from '../../mocks/conversations';
import { buildLikes } from '../../mocks/likes';
import { buildOpportunities } from '../../mocks/opportunities';
import { buildParticipations, buildSavedItems } from '../../mocks/participations';
import { buildPosts } from '../../mocks/posts';
import { buildShares } from '../../mocks/shares';
import { buildUsers } from '../../mocks/users';
import type {
  Block,
  Call,
  Comment,
  Connection,
  Conversation,
  ConversationMember,
  Like,
  Message,
  Opportunity,
  Participation,
  Post,
  Report,
  SavedItem,
  Share,
  User,
} from '../../types';
import { createDemoClock } from './clock';

/** Everything the demo stores: the mock "database" (specs/stage-1.md §14.2). */
export interface DemoData {
  users: User[];
  posts: Post[];
  comments: Comment[];
  likes: Like[];
  shares: Share[];
  opportunities: Opportunity[];
  participations: Participation[];
  savedItems: SavedItem[];
  connections: Connection[];
  conversations: Conversation[];
  conversationMembers: ConversationMember[];
  messages: Message[];
  calls: Call[];
  blocks: Block[];
  reports: Report[];
}

/** The keys of DemoData, for checking a saved snapshot. */
export const DEMO_DATA_KEYS: readonly (keyof DemoData)[] = [
  'users',
  'posts',
  'comments',
  'likes',
  'shares',
  'opportunities',
  'participations',
  'savedItems',
  'connections',
  'conversations',
  'conversationMembers',
  'messages',
  'calls',
  'blocks',
  'reports',
];

/** Builds the demo data with every date relative to `now`, as UTC ISO strings. Pure. */
export function seedDemoData(now: Date): DemoData {
  const t = createDemoClock(now);
  const likes = buildLikes(t);
  const comments = buildComments(t);
  const shares = buildShares(t);
  return {
    users: buildUsers(t),
    posts: buildPosts(t, { likes, comments, shares }),
    comments,
    likes,
    shares,
    opportunities: buildOpportunities(t),
    participations: buildParticipations(t),
    savedItems: buildSavedItems(t),
    connections: buildConnections(t),
    ...buildMessaging(t),
    blocks: [],
    reports: [],
  };
}
