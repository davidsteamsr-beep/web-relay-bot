import { Images } from "lucide-react";
import { useState } from "react";
import { PublicationCard } from "../../components/PublicationCard";
import {
  EmptyState,
  ErrorState,
  ListSkeleton,
  LoadMore,
  PageHeader,
  SearchInput,
} from "../../components/ui";
import { api } from "../../lib/api";
import { formatNumber } from "../../lib/format";
import { useDebounced } from "../../lib/useApi";
import { usePaged } from "../../lib/usePaged";

export function AdminPublications() {
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounced(search.trim(), 320);

  const { items, total, loading, loadingMore, error, hasMore, loadMore, refresh } = usePaged(
    (page) => api.publications({ search: debouncedSearch || undefined, page, page_size: 20 }),
    `admin|${debouncedSearch}`,
  );

  return (
    <div>
      <PageHeader
        eyebrow="Контент"
        title="Работы"
        subtitle="Всё, что исполнители отправили в канал"
        right={
          <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-[11px] font-medium text-chrome-300">
            {formatNumber(total)}
          </span>
        }
      />

      <SearchInput
        value={search}
        onChange={setSearch}
        placeholder="Поиск по описанию работ"
      />

      <div className="mt-4 space-y-2.5">
        {loading ? (
          <ListSkeleton rows={3} tall />
        ) : error ? (
          <ErrorState message={error} onRetry={refresh} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={Images}
            title="Работ пока нет"
            description="Как только исполнитель отправит первую работу, она появится здесь и в приватном канале."
          />
        ) : (
          <>
            {items.map((publication) => (
              <PublicationCard key={publication.id} publication={publication} />
            ))}
            <LoadMore hasMore={hasMore} loading={loadingMore} onClick={loadMore} total={total} />
          </>
        )}
      </div>
    </div>
  );
}
