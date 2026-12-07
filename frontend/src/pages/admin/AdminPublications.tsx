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
        title="Работы"
        subtitle="Всё, что отправили исполнители"
        right={
          <span className="rounded-full bg-white/[0.08] px-3 py-1.5 text-[12px] font-medium text-chrome-300">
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
