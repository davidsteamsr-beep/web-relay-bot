import { Images, Send } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { PublicationCard } from "../../components/PublicationCard";
import {
  Button,
  EmptyState,
  ErrorState,
  ListSkeleton,
  LoadMore,
  PageHeader,
} from "../../components/ui";
import { api } from "../../lib/api";
import { formatNumber } from "../../lib/format";
import { usePaged } from "../../lib/usePaged";

export function ExecutorPublications() {
  const navigate = useNavigate();
  const { items, total, loading, loadingMore, error, hasMore, loadMore, refresh } = usePaged(
    (page) => api.publications({ page, page_size: 20 }),
    "executor-works",
  );

  return (
    <div>
      <PageHeader
        eyebrow="Портфолио"
        title="Мои работы"
        subtitle="Всё, что вы отправили в канал"
        right={
          <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-[11px] font-medium text-chrome-300">
            {formatNumber(total)}
          </span>
        }
      />

      <Button
        full
        variant="ghost"
        onClick={() => navigate("/submit")}
        icon={<Send className="h-4 w-4" />}
        className="mb-4"
      >
        Отправить новую работу
      </Button>

      <div className="space-y-2.5">
        {loading ? (
          <ListSkeleton rows={3} tall />
        ) : error ? (
          <ErrorState message={error} onRetry={refresh} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={Images}
            title="Работ ещё нет"
            description="Отправьте первую работу — она сразу уйдёт в приватный канал агентства."
            action={
              <Button size="sm" icon={<Send className="h-4 w-4" />} onClick={() => navigate("/submit")}>
                Отправить работу
              </Button>
            }
          />
        ) : (
          <>
            {items.map((publication) => (
              <PublicationCard key={publication.id} publication={publication} showAuthor={false} />
            ))}
            <LoadMore hasMore={hasMore} loading={loadingMore} onClick={loadMore} total={total} />
          </>
        )}
      </div>
    </div>
  );
}
