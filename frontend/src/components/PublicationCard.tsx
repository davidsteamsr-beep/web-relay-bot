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
  PHOTO: "Изображение",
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
    <article className={cn("liquid-card overflow-hidden", className)}>
      {photo ? (
        <div className="relative h-40 w-full overflow-hidden border-b border-white/[0.06] bg-black">
          <img
            src={photo}
            alt=""
            loading="lazy"
            className="h-full w-full object-cover opacity-90"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
        </div>
      ) : null}
      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            {showAuthor && publication.executor ? (
              <Avatar user={publication.executor} size="xs" />
            ) : null}
            <div className="min-w-0">
              {showAuthor && publication.executor ? (
                <p className="truncate text-[12px] font-medium text-chrome-100">
                  {displayName(publication.executor)}
                </p>
              ) : null}
              <p className="text-[10px] text-chrome-600">{formatDate(publication.created_at)}</p>
            </div>
          </div>
          <Badge tone="outline" className="shrink-0">
            <Icon className="h-3 w-3" />
            {mediaLabels[publication.media_type]}
          </Badge>
        </div>

        <p className="mt-3 line-clamp-5 whitespace-pre-line text-[12.5px] leading-relaxed text-chrome-300">
          {publication.description}
        </p>

        <div className="mt-3.5 flex flex-wrap items-center gap-2">
          {publication.link_url ? (
            <a
              href={publication.link_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-white/[0.09] bg-white/[0.03] px-2.5 py-1 text-[10.5px] text-chrome-300 transition hover:border-white/25 hover:text-white"
            >
              <ExternalLink className="h-3 w-3 shrink-0" />
              <span className="truncate">{publication.link_url.replace(/^https?:\/\//, "")}</span>
              <ArrowUpRight className="h-3 w-3 shrink-0" />
            </a>
          ) : null}
          {publication.channel_message_id ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.06] px-2.5 py-1 text-[10px] text-chrome-600">
              <MessageSquare className="h-3 w-3" />
              #{publication.channel_message_id}
            </span>
          ) : null}
        </div>
      </div>
    </article>
  );
}
