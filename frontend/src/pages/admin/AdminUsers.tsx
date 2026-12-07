import { UserPlus, Users } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { UserCard } from "../../components/UserCard";
import {
  Button,
  EmptyState,
  ErrorState,
  Field,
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
  NEW: "Пока никого. Сюда падают новые подписчики канала и все, кто запустил бота, — роль выдаёте вы.",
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
  const [telegramId, setTelegramId] = useState("");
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
    setTelegramId("");
    setFormError(null);
  };

  const addUser = async () => {
    const id = Number(telegramId);
    if (!telegramId || !Number.isSafeInteger(id) || id <= 0) {
      setFormError("Введите числовой Telegram ID, например 123456789");
      return;
    }
    setCreating(true);
    setFormError(null);
    try {
      const created = await api.createUser({ telegram_id: id });
      toast.success("Добавлен в «Новые»", displayName(created));
      haptic("medium");
      closeAdd();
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
          <div className="flex items-center gap-2">
            <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-[11px] font-medium text-chrome-300">
              {formatNumber(total)}
            </span>
            <Button
              variant="ghost"
              size="sm"
              icon={<UserPlus className="h-3.5 w-3.5" />}
              onClick={() => setAddOpen(true)}
            >
              Добавить
            </Button>
          </div>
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
            title={role === "NEW" ? "Новых нет" : "Никого не нашли"}
            description={emptyDescriptions[role]}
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
        title="Добавить по Telegram ID"
        description="Человек сразу попадёт в «Новые» — роль выдадите в его карточке."
        footer={
          <Button full loading={creating} onClick={() => void addUser()}>
            Добавить
          </Button>
        }
      >
        <Field
          label="Telegram ID"
          hint="Число, а не @username. Узнать можно у самого человека или через @userinfobot."
          error={formError}
        >
          <TextInput
            inputMode="numeric"
            autoComplete="off"
            placeholder="123456789"
            value={telegramId}
            onChange={(event) => {
              setTelegramId(event.target.value.replace(/\D/g, ""));
              setFormError(null);
            }}
          />
        </Field>
      </Sheet>
    </div>
  );
}
