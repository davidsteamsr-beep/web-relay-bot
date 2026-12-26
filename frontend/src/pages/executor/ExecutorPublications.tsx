import { useState } from "react";
import { useDebounced } from "../../lib/useApi";
import { SearchInput } from "../../components/ui";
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
  const [query,setQuery] = useState("");
  const search = useDebounced(query.trim(),250);
  const navigate = useNavigate();
  const { items, total, loading, loadingMore, error, hasMore, loadMore, refresh } = usePaged(
    (page) => api.publications({ page, page_size: 20, search: search || undefined }),
    "executor-works" + search,
  );

  return (
    <div>
      <PageHeader
        title="Мои работы"
        subtitle="Всё, что вы отправили в канал"
        right={
          <span className="rounded-full bg-white/[0.08] px-3 py-1.5 text-[12px] font-medium text-chrome-300">
            {formatNumber(total)}
          </span>
        }
      />

      <SearchInput className="mb-3" value={query} onChange={setQuery} placeholder="Поиск по работам"/>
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
            title={search ? "Ничего не найдено" : "Работ ещё нет"}
            description={search ? "Попробуйте другой запрос." : "Отправьте первую работу в канал агентства."}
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
