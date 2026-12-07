import { Activity, Filter, X } from "lucide-react";
import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ActivityFeed } from "../../components/ActivityFeed";
import {
  EmptyState,
  ErrorState,
  FilterChip,
  ListSkeleton,
  LoadMore,
  PageHeader,
  SearchInput,
} from "../../components/ui";
import { api } from "../../lib/api";
import { displayName, formatNumber } from "../../lib/format";
import type { ActivityTypeOption } from "../../lib/types";
import { useApi, useDebounced } from "../../lib/useApi";
import { usePaged } from "../../lib/usePaged";

export function AdminActivity() {
  const [params, setParams] = useSearchParams();
  const userId = Number(params.get("user")) || undefined;
  const [type, setType] = useState<string>("ALL");
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounced(search.trim(), 320);

  const types = useApi(() => api.activityTypes(), []);
  const userInfo = useApi(
    () => (userId ? api.userDetail(userId) : Promise.resolve(null)),
    [userId],
  );

  const { items, total, loading, loadingMore, error, hasMore, loadMore, refresh } = usePaged(
    (page) =>
      api.activity({
        user_id: userId,
        action_type: type === "ALL" ? undefined : type,
        search: debouncedSearch || undefined,
        page,
        page_size: 30,
      }),
    `${userId ?? ""}|${type}|${debouncedSearch}`,
  );

  const visibleTypes = useMemo(() => {
    const list: ActivityTypeOption[] = types.data ?? [];
    return list.slice(0, 14);
  }, [types.data]);

  return (
    <div>
      <PageHeader
        title="Журнал"
        subtitle="Все события системы"
        right={
          <span className="rounded-full bg-white/[0.08] px-3 py-1.5 text-[12px] font-medium text-chrome-300">
            {formatNumber(total)}
          </span>
        }
      />

      {userId ? (
        <div className="mb-3 flex items-center gap-2 rounded-2xl bg-[#1c1c1e] px-3 py-2.5">
          <Filter className="h-4 w-4 shrink-0 text-chrome-500" />
          <p className="min-w-0 flex-1 truncate text-[13px] text-chrome-300">
            <span className="text-white">
              {userInfo.data ? displayName(userInfo.data) : `ID ${userId}`}
            </span>
          </p>
          <button
            type="button"
            aria-label="Сбросить фильтр"
            onClick={() => setParams({})}
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-chrome-500 transition active:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : null}

      <div className="space-y-3">
        <SearchInput value={search} onChange={setSearch} placeholder="Поиск по событиям и деталям" />
        <div className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4 pb-0.5">
          <FilterChip active={type === "ALL"} onClick={() => setType("ALL")}>
            Все события
          </FilterChip>
          {visibleTypes.map((option) => (
            <FilterChip
              key={option.value}
              active={type === option.value}
              onClick={() => setType(option.value)}
            >
              {option.title}
            </FilterChip>
          ))}
        </div>
      </div>

      <div className="mt-4">
        {loading ? (
          <ListSkeleton rows={6} tall />
        ) : error ? (
          <ErrorState message={error} onRetry={refresh} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={Activity}
            title="Событий нет"
            description="Измените фильтр или поиск."
          />
        ) : (
          <>
            <ActivityFeed items={items} />
            <LoadMore hasMore={hasMore} loading={loadingMore} onClick={loadMore} total={total} />
          </>
        )}
      </div>
    </div>
  );
}
