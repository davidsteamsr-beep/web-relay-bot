import { Plus, Users } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { UserCard } from "../../components/UserCard";
import {
  Button,
  EmptyState,
  ErrorState,
  Field,
  IconButton,
  ListSkeleton,
  LoadMore,
  PageHeader,
  SearchInput,
  Segmented,
  Sheet,
  TextInput,
} from "../../components/ui";
import { api, extractErrorMessage } from "../../lib/api";
import type { Role } from "../../lib/types";
import { displayName, formatNumber } from "../../lib/format";
import { haptic } from "../../lib/telegram";
import { useDebounced } from "../../lib/useApi";
import { usePaged } from "../../lib/usePaged";
import { useToast } from "../../store/ToastContext";

type RoleFilter = "ALL" | Role;

const roleOptions: Array<{ value: RoleFilter; label: string }> = [
  { value: "NEW", label: "Новые" },
  { value: "ALL", label: "Все" },
  { value: "MANAGER", label: "Менеджеры" },
  { value: "EXECUTOR", label: "Исполнители" },
  { value: "ADMIN", label: "Админы" },
];

const emptyDescriptions: Record<RoleFilter, string> = {
  NEW: "Сюда попадают новые подписчики канала и все, кто запустил бота. Остальных добавьте по @username — роль выдадите в карточке.",
  ALL: "Попробуйте изменить запрос. Новые пользователи появляются, когда подписываются на канал или запускают бота.",
  ADMIN: "Администраторов пока нет — назначьте роль в карточке пользователя.",
  MANAGER: "Менеджеров пока нет.",
  EXECUTOR: "Исполнителей пока нет.",
};

export function AdminUsers() {
  const navigate = useNavigate();
  const toast = useToast();
  const [search, setSearch] = useState("");
  const [role, setRole] = useState<RoleFilter>("NEW");
  const [addOpen, setAddOpen] = useState(false);
  const [username, setUsername] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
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

  const closeAdd = () => {
    setAddOpen(false);
    setUsername("");
    setFormError(null);
  };

  const addUser = async () => {
    const value = username.trim().replace(/^@+/, "");
    if (!value) {
      setFormError("Введите @username");
      return;
    }
    setCreating(true);
    setFormError(null);
    try {
      const created = await api.createUser({ username: value });
      toast.success("Добавлен в «Новые»", displayName(created));
      haptic("medium");
      closeAdd();
      refresh();
      navigate(`/users/${created.id}`);
    } catch (reason) {
      setFormError(extractErrorMessage(reason));
    } finally {
      setCreating(false);
    }
  };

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
        <div className="flex items-center gap-2">
          <Segmented
            className="min-w-0 flex-1"
            options={roleOptions}
            value={role}
            onChange={setRole}
          />
          <IconButton
            label="Добавить в «Новые»"
            onClick={() => setAddOpen(true)}
            className="shrink-0"
          >
            <Plus className="h-4 w-4" />
          </IconButton>
        </div>
      </div>

      <div className="mt-4 space-y-2.5">
        {loading ? (
          <ListSkeleton rows={6} />
        ) : error ? (
          <ErrorState message={error} onRetry={refresh} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={Users}
            title={role === "NEW" ? "Новых нет" : "Никого не нашли"}
            description={emptyDescriptions[role]}
            action={
              role === "NEW" ? (
                <Button
                  variant="ghost"
                  size="sm"
                  icon={<Plus className="h-3.5 w-3.5" />}
                  onClick={() => setAddOpen(true)}
                >
                  Добавить @username
                </Button>
              ) : undefined
            }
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

      <Sheet
        open={addOpen}
        onClose={closeAdd}
        title="Добавить в «Новые»"
        description="Человек появится в списке без доступа. Роль выдадите в его карточке."
        footer={
          <Button full loading={creating} onClick={() => void addUser()}>
            Добавить
          </Button>
        }
      >
        <Field
          label="Telegram-юзернейм"
          hint="Например @username. Когда человек откроет бота, профиль сам привяжется к его аккаунту."
          error={formError}
        >
          <TextInput
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            placeholder="@username"
            value={username}
            onChange={(event) => {
              setUsername(event.target.value);
              setFormError(null);
            }}
          />
        </Field>
      </Sheet>
    </div>
  );
}
