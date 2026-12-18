import { useEffect, useState } from 'react';
import { BackLabelProvider } from '../../components/BackLabelProvider';
import { ConversationListItem } from '../../components/ConversationListItem';
import { EmptyState } from '../../components/EmptyState';
import { Skeleton } from '../../components/Skeleton';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { listConversations, subscribeToInbox } from '../../services/messaging';
import type { ConversationSummary } from '../../types';
import styles from './MessagesPage.module.css';

/**
 * /messages: the inbox (specs/product.md §12.1). Requests from people you're not connected to sit
 * above the conversations until accepted. Refreshes live when a message arrives or is read.
 */
export function MessagesPage() {
  useDocumentTitle('Messages');
  const [list, setList] = useState<ConversationSummary[]>();
  const [error, setError] = useState<Error>();
  // Loads now and again on every inbox change; the list on show stays until the new one arrives.
  useEffect(() => {
    let latest = 0;
    const load = () => {
      latest += 1;
      const request = latest;
      listConversations().then(
        (data) => {
          if (request === latest) setList(data);
        },
        (reason: unknown) => {
          if (request === latest) setError(reason instanceof Error ? reason : new Error(String(reason)));
        },
      );
    };
    load();
    const stop = subscribeToInbox(load);
    return () => {
      latest = -1;
      stop();
    };
  }, []);

  if (error && !list) throw error;

  const requests = list?.filter((c) => c.incomingRequest) ?? [];
  const conversations = list?.filter((c) => !c.incomingRequest) ?? [];

  return (
    <BackLabelProvider label="Messages">
      <div className={styles.page}>
        <h1 className={styles.title}>Messages</h1>
        {!list ? (
          <Skeleton variant="profile" count={1} label="Loading your conversations…" />
        ) : list.length === 0 ? (
          <EmptyState title="No conversations yet" message="Start one with “Message” on someone’s profile." />
        ) : (
          <>
            {requests.length > 0 && (
              <section aria-labelledby="requests-heading" className={styles.section}>
                <h2 id="requests-heading" className={styles.heading}>
                  Requests <span className={styles.count}>({requests.length})</span>
                </h2>
                <p className={styles.hint}>From people you’re not connected to. They can’t send more until you accept.</p>
                <ul className={styles.list}>
                  {requests.map((conversation) => (
                    <ConversationListItem key={conversation.id} conversation={conversation} />
                  ))}
                </ul>
              </section>
            )}
            <section aria-labelledby="conversations-heading" className={styles.section}>
              <h2 id="conversations-heading" className={requests.length > 0 ? styles.heading : 'visually-hidden'}>
                Conversations
              </h2>
              {conversations.length === 0 ? (
                <EmptyState size="compact" title="No conversations yet" />
              ) : (
                <ul className={styles.list}>
                  {conversations.map((conversation) => (
                    <ConversationListItem key={conversation.id} conversation={conversation} />
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </div>
    </BackLabelProvider>
  );
}
