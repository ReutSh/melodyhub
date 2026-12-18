import type { Conversation, Permission, User } from '../types';
import { areConnected } from './connections';
import { store } from './store';

/**
 * Who may message or call whom (specs/product.md §12.3), checked by the services and shown by the UI.
 * - A block stops both directions. The blocked person only sees "isn't accepting".
 * - Privacy settings govern **starting** a conversation or a call. An accepted conversation keeps
 *   working for messages; calls in it follow the callee's call setting, except that a conversation
 *   the callee started is always callable ("conversations you started keep working both ways").
 * - A pending request: the sender can send one message; the recipient must accept first.
 */

const ALLOWED: Permission = { allowed: true };
const deny = (reason: string): Permission => ({ allowed: false, reason });

export function hasBlocked(blockerId: string, blockedId: string): boolean {
  return store.blocks.some((block) => block.blockerId === blockerId && block.blockedId === blockedId);
}

function blockPermission(me: string, peer: User, noun: 'messages' | 'calls'): Permission | undefined {
  if (hasBlocked(me, peer.id)) return deny(`You blocked ${peer.name}`);
  if (hasBlocked(peer.id, me)) return deny(`This person isn't accepting ${noun}`);
  return undefined;
}

function pendingPermission(me: string, peer: User, conversation: Conversation): Permission | undefined {
  if (conversation.requestState !== 'pending') return undefined;
  if (conversation.requestedBy !== me) return deny(`Accept ${peer.name}'s message to reply`);
  return undefined;
}

export function messagePermission(me: string, peer: User, conversation?: Conversation): Permission {
  const blocked = blockPermission(me, peer, 'messages');
  if (blocked) return blocked;
  if (conversation) {
    const pending = pendingPermission(me, peer, conversation);
    if (pending) return pending;
    if (conversation.requestState === 'pending') {
      const sent = store.messages.some((m) => m.conversationId === conversation.id && m.senderId === me);
      return sent ? deny(`You can send more once ${peer.name} accepts`) : ALLOWED;
    }
    return ALLOWED;
  }
  if (peer.whoCanMessage === 'nobody') return deny(`${peer.name} isn't accepting new messages`);
  if (peer.whoCanMessage === 'connections' && !areConnected(me, peer.id)) {
    return deny(`${peer.name} only accepts messages from connections`);
  }
  return ALLOWED;
}

export function callPermission(me: string, peer: User, conversation?: Conversation): Permission {
  const blocked = blockPermission(me, peer, 'calls');
  if (blocked) return blocked;
  if (conversation) {
    const pending = pendingPermission(me, peer, conversation);
    if (pending) return pending;
    if (conversation.requestState === 'pending') return deny(`You can call once ${peer.name} accepts`);
    if (conversation.createdBy === peer.id) return ALLOWED;
  } else if (!areConnected(me, peer.id) && peer.whoCanCall !== 'nobody') {
    // A first contact with a non-connection is a message request, and requests allow no calls.
    return deny(`Message ${peer.name} first: calls open once they accept`);
  }
  if (peer.whoCanCall === 'nobody') return deny(`${peer.name} isn't accepting calls`);
  if (peer.whoCanCall === 'connections' && !areConnected(me, peer.id)) return deny(`${peer.name} only accepts calls from connections`);
  return ALLOWED;
}
