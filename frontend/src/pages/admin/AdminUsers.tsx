import { Users } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { UserCard } from "../../components/UserCard";
import {
  EmptyState,
  ErrorState,
  ListSkeleton,
  LoadMore,
  PageHeader,
  SearchInput,
  Segmented,
} from "../../components/ui";
import { api } from "../../lib/api";
import type { Role } from "../../lib/types";
import { formatNumber } from "../../lib/format";
import { useDebounced } from "../../lib/useApi";
import { usePaged } from "../../lib/usePaged";

type RoleFilter = "ALL" | Role;

const roleOptions: Array<{ value: RoleFilter; label: string }> = [
  { value: "ALL", label: "Все" },
  { value: "ADMIN", label: "Админы" },
  { value: "MANAGER", label: "Менеджеры" },
  { value: "EXECUTOR", label: "Исполнители" },
];

export function AdminUsers() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [role, setRole] = useState<RoleFilter>("ALL");
  const debouncedSearch = useDebounced(search.trim(), 320);

  const { items, total, loading, loadingMore, error, hasMore, loadMore, refresh } = usePaged(
    (page) =>
      api.users({
        search: debouncedSearch || undefined,
        role: role === "ALL" ? undefined : role,
        page,
        page_size: 20,
      }),
    `${debouncedSearch}|${role}`,
  );

  return (
    <div>
      <PageHeader
        eyebrow="Команда"
        title="Пользователи"
        subtitle="Роли, доступ и реферальные связи"
        right={
          <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-[11px] font-medium text-chrome-300">
            {formatNumber(total)}
          </span>
        }
      />

      <div className="space-y-3">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Имя, @username или Telegram ID"
        />
        <Segmented options={roleOptions} value={role} onChange={setRole} />
      </div>

      <div className="mt-4 space-y-2.5">
        {loading ? (
          <ListSkeleton rows={6} />
        ) : error ? (
          <ErrorState message={error} onRetry={refresh} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={Users}
            title="Никого не нашли"
            description="Попробуйте изменить запрос или фильтр по роли. Новые пользователи появляются после первого входа в бота."
          />
        ) : (
          <>
            {items.map((user) => (
              <UserCard
                key={user.id}
                user={user}
                onClick={() => navigate(`/users/${user.id}`)}
              />
            ))}
            <LoadMore hasMore={hasMore} loading={loadingMore} onClick={loadMore} total={total} />
          </>
        )}
      </div>
    </div>
  );
}
