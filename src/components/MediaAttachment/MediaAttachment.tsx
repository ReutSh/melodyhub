import type { ReactElement } from 'react';
import type { MediaAttachment as MediaAttachmentData } from '../../types';
import { AudioPlayer } from '../AudioPlayer';
import { ImageViewer } from '../ImageViewer';
import { VideoPlayer } from '../VideoPlayer';

export interface MediaAttachmentProps {
  media: MediaAttachmentData;
}

/** Picks the right player or viewer for an attachment's type. */
export function MediaAttachment({ media }: MediaAttachmentProps): ReactElement {
  switch (media.type) {
    case 'audio':
      return (
        <AudioPlayer
          src={media.url}
          title={media.title}
          posterUrl={media.posterUrl}
          durationSeconds={media.durationSeconds}
          alt={media.alt}
        />
      );
    case 'video':
      return (
        <VideoPlayer
          src={media.url}
          posterUrl={media.posterUrl}
          width={media.width}
          height={media.height}
          alt={media.alt}
          title={media.title}
        />
      );
    case 'image':
      return <ImageViewer src={media.url} alt={media.alt} width={media.width} height={media.height} />;
    default: {
      const unsupported: never = media;
      return unsupported;
    }
  }
}
