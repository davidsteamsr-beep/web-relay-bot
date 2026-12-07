import {
  ArrowUpRight,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Link2,
  MessageSquare,
  Play,
} from "lucide-react";
import { cn } from "../lib/cn";
import { formatDate, displayName } from "../lib/format";
import { mediaUrl } from "../lib/api";
import type { MediaType, Publication } from "../lib/types";
import { Avatar, Badge } from "./ui";

const mediaLabels: Record<MediaType, string> = {
  PHOTO: "Фото",
  VIDEO: "Видео",
  DOCUMENT: "Файл",
  LINK: "Ссылка",
};

const mediaIcons: Record<MediaType, typeof ImageIcon> = {
  PHOTO: ImageIcon,
  VIDEO: Play,
  DOCUMENT: FileText,
  LINK: Link2,
};

export function PublicationCard({
  publication,
  showAuthor = true,
  className,
}: {
  publication: Publication;
  showAuthor?: boolean;
  className?: string;
}) {
  const Icon = mediaIcons[publication.media_type] ?? FileText;
  const photo = publication.media_type === "PHOTO" ? mediaUrl(publication.file_url) : "";

  return (
    <article className={cn("liquid-card overflow-hidden rounded-[18px]", className)}>
      {photo ? (
        <div className="relative h-44 w-full overflow-hidden bg-black">
          <img
            src={photo}
            alt=""
            loading="lazy"
            className="h-full w-full object-cover"
          />
        </div>
      ) : null}
      <div className="p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            {showAuthor && publication.executor ? (
              <Avatar user={publication.executor} size="xs" />
            ) : null}
            <div className="min-w-0">
              {showAuthor && publication.executor ? (
                <p className="truncate text-[14px] font-medium text-white">
                  {displayName(publication.executor)}
                </p>
              ) : null}
              <p className="text-[12px] text-chrome-500">
                {formatDate(publication.created_at)}
              </p>
            </div>
          </div>
          <Badge tone="neutral" className="shrink-0">
            <Icon className="h-3 w-3" />
            {mediaLabels[publication.media_type]}
          </Badge>
        </div>

        <p className="mt-3 line-clamp-6 whitespace-pre-line text-[14px] leading-relaxed text-chrome-200">
          {publication.description}
        </p>

        {publication.link_url || publication.channel_message_id ? (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {publication.link_url ? (
              <a
                href={publication.link_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-white/[0.07] px-3 py-1.5 text-[12px] text-chrome-200 transition active:bg-white/[0.12]"
              >
                <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">
                  {publication.link_url.replace(/^https?:\/\//, "")}
                </span>
                <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
              </a>
            ) : null}
            {publication.channel_message_id ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.07] px-3 py-1.5 text-[12px] text-chrome-400">
                <MessageSquare className="h-3.5 w-3.5" />В канале
              </span>
            ) : null}
          </div>
        ) : null}
      </div>
    </article>
  );
}
