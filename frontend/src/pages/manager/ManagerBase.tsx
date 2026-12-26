import { Metal } from "../../components/Studio";
import { useLocation } from "react-router-dom";
import { usePaged } from "../../lib/usePaged";
import { useAuth } from "../../store/AuthContext";
import { Screen } from "../../lib/screen";
import { motion } from "framer-motion";
import {
  Handshake,
  MapPin,
  Phone,
  PhoneMissed,
  PhoneOff,
  PhoneOutgoing,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import { useContext, useLayoutEffect, useEffect, useMemo, useState } from "react";
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  Field,
  ListSkeleton,
  LoadMore,
  PageHeader,
  Segmented,
  Sheet,
  TextArea,
  TextInput,
} from "../../components/ui";
import { api, extractErrorMessage } from "../../lib/api";
import { cn } from "../../lib/cn";
import { formatNumber, formatPhone, plural } from "../../lib/format";
import {
  copyToClipboard,
  haptic,
  openExternalLink,
  startPhoneCall,
} from "../../lib/telegram";
import type { CallResult, Messenger, PhoneContact } from "../../lib/types";
import { useToast } from "../../store/ToastContext";

const PAGE_SIZE = 20;
const PENDING_KEY = "webrelay.pending_call";

const RESULT_META: Record<
  CallResult,
  { label: string; hint: string; icon: LucideIcon; tone: string }
> = {
  NO_ANSWER: {
    label: "Не ответил",
    hint: "Сразу уйдёт в «Закрытые»",
    icon: PhoneMissed,
    tone: "text-[#e1e1e1] bg-[#e1e1e1]/10",
  },
  REFUSED: {
    label: "Отказался",
    hint: "Сразу уйдёт в «Закрытые»",
    icon: XCircle,
    tone: "text-[#e1e1e1] bg-[#e1e1e1]/10",
  },
  DEMO: {
    label: "Согласился на демо",
    hint: "Активный лид — заполнить карточку",
    icon: Handshake,
    tone: "text-[#e1e1e1] bg-[#e1e1e1]/10",
  },
  CALLBACK: {
    label: "Перезвонить",
    hint: "Активный лид — клиент просил позже",
    icon: PhoneOutgoing,
    tone: "text-[#e1e1e1] bg-[#e1e1e1]/12",
  },
};

const LEAD_CARD_RESULTS: CallResult[] = ["DEMO", "CALLBACK"];

const MESSENGERS: Array<{ value: Messenger; label: string }> = [
  { value: "MAX", label: "Max" },
  { value: "TELEGRAM", label: "Telegram" },
  { value: "WHATSAPP", label: "WhatsApp" },
];

function mapsUrl(contact: PhoneContact): string {
  const name =
    contact.business_name && contact.business_name !== "Без названия"
      ? contact.business_name
      : "";
  const query = [name, contact.address].filter(Boolean).join(", ");
  const target = query || contact.phone;
  return `https://yandex.ru/maps/?text=${encodeURIComponent(target)}`;
}

function readPending(key: string): PhoneContact | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PhoneContact;
    return parsed && typeof parsed.id === "number" ? parsed : null;
  } catch {
    return null;
  }
}

export function ManagerBase() {
  const toast = useToast();
  const { active } = useContext(Screen);
  const location = useLocation();
  const [mode, setMode] = useState<"list" | "focus">("list");
  useLayoutEffect(() => {
    if (active && location.state?.focus) {
      setMode("focus");
      window.scrollTo(0, 0);
    }
  }, [location.key, active]);
  const pendingKey = PENDING_KEY + "." + useAuth().user!.id;
  const clearPending = () => localStorage.removeItem(pendingKey);
  const { items, setItems, total, setTotal, loading, loadingMore, error, loadMore, refresh } =
    usePaged(page => api.baseContacts(page, PAGE_SIZE), "base");

  const [callTarget, setCallTarget] = useState<PhoneContact | null>(null);
  const [resultTarget, setResultTarget] = useState<PhoneContact | null>(null);
  const [result, setResult] = useState<CallResult>("NO_ANSWER");
  const [note, setNote] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [niche, setNiche] = useState("");
  const [searchPhone, setSearchPhone] = useState("");
  const [messenger, setMessenger] = useState<Messenger | null>(null);
  const [messengerContact, setMessengerContact] = useState("");
  const [contactPerson, setContactPerson] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!active) return;
    const openPending = () => {
      if (document.visibilityState !== "visible") return;
      const pending = readPending(pendingKey);
      if (pending) {
        setCallTarget(null);
        setResultTarget((current) => current ?? pending);
      }
    };
    document.addEventListener("visibilitychange", openPending);
    window.addEventListener("focus", openPending);
    openPending();
    return () => {
      document.removeEventListener("visibilitychange", openPending);
      window.removeEventListener("focus", openPending);
    };
  }, [active, pendingKey]);

  // Дозвон открывается системным диалером: когда приложение уходит в фон,
  // шторка «Позвонить» больше не нужна.
  useEffect(() => {
    const closeOnHide = () => {
      if (document.visibilityState === "hidden") setCallTarget(null);
    };
    document.addEventListener("visibilitychange", closeOnHide);
    return () => document.removeEventListener("visibilitychange", closeOnHide);
  }, []);

  const startCall = (contact: PhoneContact | null) => {
    if (!contact) return;
    localStorage.setItem(pendingKey, JSON.stringify(contact));
    haptic("medium");
    startPhoneCall(contact.phone);
  };

  const copyNumber = async (contact: PhoneContact | null) => {
    if (!contact) return;
    const ok = await copyToClipboard(contact.phone);
    if (ok) {
      haptic("success");
      toast.success("Номер скопирован", formatPhone(contact.phone));
    } else {
      haptic("error");
      toast.error("Не удалось скопировать", "Наберите номер вручную");
    }
  };

  const openResult = () => {
    const contact = callTarget ?? readPending(pendingKey) ?? items[0];
    if (!contact) return;
    setResultTarget(contact);
    setCallTarget(null);
    clearPending();
  };

  useEffect(() => {
    if (!resultTarget) return;
    setResult("NO_ANSWER");
    setNote("");
    setBusinessName(resultTarget.business_name);
    setNiche("");
    setSearchPhone(resultTarget.phone);
    setMessenger("TELEGRAM");
    setMessengerContact("");
    setContactPerson("");
  }, [resultTarget?.id]);

  const closeResult = () => {
    if (saving) return;
    clearPending();
    setResultTarget(null);
  };

  const needsLeadCard = LEAD_CARD_RESULTS.includes(result);
  const canSubmitLead =
    businessName.trim().length > 0 &&
    niche.trim().length > 0 &&
    (result !== "DEMO" ||
      (searchPhone.trim().length > 0 &&
        messenger !== null &&
        messengerContact.trim().length > 0));

  const submit = async () => {
    if (!resultTarget) return;
    if (needsLeadCard && !canSubmitLead) return;
    setSaving(true);
    try {
      const lead = await api.saveCallResult(resultTarget.id, {
        result,
        business_name: businessName.trim() || undefined,
        niche: needsLeadCard ? niche.trim() || undefined : undefined,
        phone: searchPhone.trim() || undefined,
        note: note.trim() || undefined,
        contact_person:
          needsLeadCard && result === "DEMO" ? contactPerson.trim() || undefined : undefined,
        messenger: result === "DEMO" ? messenger ?? undefined : undefined,
        messenger_contact:
          result === "DEMO" ? messengerContact.trim() || undefined : undefined,
      });
      setItems((prev) => prev.filter((item) => item.id !== resultTarget.id));
      setTotal((value) => Math.max(0, value - 1));
      clearPending();
      setResultTarget(null);
      setNote("");
      setNiche("");
      toast.success(
        "Лид сохранён",
        lead.status === "CLOSED" ? "Ушёл в «Закрытые»" : "Ушёл в «Активные»",
      );
      haptic("success");
    } catch (reason) {
      toast.error("Не удалось сохранить", extractErrorMessage(reason));
    } finally {
      setSaving(false);
    }
  };

  const first = items[0];
  const hasMore = items.length < total;
  const hint = useMemo(() => {
    if (!total) return "Номера выдаёт администратор через /send";
    return `${plural(total, "номер", "номера", "номеров")} на обзвон`;
  }, [total]);

  return (
    <div>
      <PageHeader
        title="База"
        subtitle={hint}
        right={
          total ? (
            <Metal name="stack" size={56}/>
          ) : undefined
        }
      />

      <Segmented<"list" | "focus"> className="mode-switch mb-4" value={mode} onChange={setMode}
        options={[{ value: "list", label: "Список" }, { value: "focus", label: "Фокус" }]}/>
      <div className="space-y-2.5">
        {loading ? (
          <ListSkeleton rows={4} tall />
        ) : error && items.length === 0 ? (
          <ErrorState message={error} onRetry={refresh} />
        ) : items.length === 0 && total > 0 ? (
          <Button full onClick={refresh}>Обновить список</Button>
        ) : items.length === 0 ? (
          <EmptyState
            icon={Phone}
            title="База пуста"
            description="Администратор пришлёт номера командой /send — они появятся здесь и будут ждать звонка."
            action={
              <Button variant="ghost" size="sm" onClick={() => refresh()}>
                Обновить
              </Button>
            }
          />
        ) : mode === "focus" ? (
          <motion.article className="liquid-card focus-contact" key={first.id}
            initial={{ opacity: .48, y: 12, scale: .975 }} animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: "spring", stiffness: 390, damping: 32 }}>
            <Metal name="phone" size={88}/>
            <h2>{first.business_name}</h2>
            {first.address && <p>{first.address}</p>}
            <strong aria-live="polite">{formatPhone(first.phone)}</strong>
            <Button full size="lg" icon={<Phone size={18}/>} onClick={() => startCall(first)}>Позвонить</Button>
            <div className="duet">
              <Button variant="ghost" onClick={() => void copyNumber(first)}>Скопировать</Button>
              <Button variant="ghost" onClick={() => openExternalLink(mapsUrl(first))}>Карточка ↗</Button>
            </div>
            <Button full variant="plain" onClick={openResult}>Отметить итог</Button>
          </motion.article>
        ) : (
          <>
            {items.map((contact, index) => (
              <motion.article
                key={contact.id}
                layout={index < 10 ? "position" : false}
                initial={{ opacity: 0.6, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.21,
                  delay: Math.min(index, 3) * 0.018,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="liquid-card contact-row p-4"
              >
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      haptic("light");
                      setCallTarget(contact);
                    }}
                    className="min-w-0 flex-1 text-left transition active:opacity-70"
                  >
                    <Phone className="call-icon" />
                    <p className="phone-number text-[23px] font-semibold leading-none tracking-[-0.03em] tabular-nums text-white">
                      {formatPhone(contact.phone)}
                    </p>
                    <p className="mt-2 truncate text-[13.5px] font-medium text-chrome-200">
                      {contact.business_name}
                    </p>
                    {contact.address ? (
                      <p className="mt-0.5 flex items-center gap-1 truncate text-[12px] text-chrome-600">
                        <MapPin className="h-3 w-3 shrink-0" strokeWidth={2} />
                        <span className="truncate">{contact.address}</span>
                      </p>
                    ) : null}
                  </button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="shrink-0"
                    onClick={() => openExternalLink(mapsUrl(contact))}
                  >
                    Карточка
                  </Button>
                </div>
              </motion.article>
            ))}
            {error ? (
              <p className="px-2 py-1 text-center text-[12px] text-[#e1e1e1]">{error}</p>
            ) : null}
            <LoadMore
              hasMore={hasMore}
              loading={loadingMore}
              onClick={() => void loadMore()}
              total={total}
            />
          </>
        )}
      </div>

      <Sheet
        open={callTarget !== null}
        onClose={() => setCallTarget(null)}
        title="Позвонить"
        description={callTarget ? callTarget.business_name : undefined}
        footer={
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => startCall(callTarget)}
              className="btn-metal h-[50px] w-full rounded-[14px] px-5 text-[16px] tracking-[-0.01em]"
            >
              <Phone className="h-4 w-4" />
              Позвонить
            </button>
            <button
              type="button"
              onClick={() => void copyNumber(callTarget)}
              className="w-full py-1.5 text-center text-[12.5px] font-medium text-chrome-500 transition active:text-white"
            >
              Скопировать номер
            </button>
            <button
              type="button"
              onClick={openResult}
              className="w-full py-0.5 text-center text-[12.5px] font-medium text-chrome-600 transition active:text-white"
            >
              Звонок не открылся — отметить итог
            </button>
          </div>
        }
      >
        {callTarget ? (
          <div className="pb-2 text-center">
            <p className="text-[30px] font-semibold leading-none tracking-[-0.03em] tabular-nums text-white">
              {formatPhone(callTarget.phone)}
            </p>
            {callTarget.address ? (
              <p className="mt-2 text-[13px] leading-snug text-chrome-500">{callTarget.address}</p>
            ) : null}
            <p className="mt-4 text-[12.5px] leading-relaxed text-chrome-600">
              После звонка вернитесь в приложение — откроется выбор итога. Если
              диалер не открылся, скопируйте номер и наберите вручную.
            </p>
          </div>
        ) : null}
      </Sheet>

      <Sheet
        open={resultTarget !== null}
        onClose={closeResult}
        title="Итог звонка"
        description={resultTarget ? `${formatPhone(resultTarget.phone)} · ${resultTarget.business_name}` : undefined}
        footer={
          <Button
            full
            size="lg"
            loading={saving}
            disabled={needsLeadCard && !canSubmitLead}
            onClick={() => void submit()}
          >
            {needsLeadCard ? "Создать лид" : "Сохранить итог"}
          </Button>
        }
      >
        {resultTarget ? (
          <div className="space-y-4 pb-1">
            <div className="space-y-2">
              {(Object.keys(RESULT_META) as CallResult[]).map((value) => {
                const meta = RESULT_META[value];
                const Icon = meta.icon;
                const active = result === value;
                return (
                  <button
                    key={value}
                    aria-pressed={active}
                    type="button"
                    onClick={() => {
                      haptic("light");
                      setResult(value);
                    }}
                    className={cn(
                      "optic call-outcome flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-left transition active:scale-[0.99]",
                      active ? "bg-white/[0.09] ring-1 ring-white/[0.12]" : "bg-[#262626]",
                    )}
                  >
                    <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-full", meta.tone)}>
                      <Icon className="h-[18px] w-[18px]" strokeWidth={1.9} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] font-medium text-white">{meta.label}</span>
                      <span className="mt-0.5 block text-[11.5px] text-chrome-600">{meta.hint}</span>
                    </span>
                    {active ? (
                      <span className="h-2 w-2 shrink-0 rounded-full bg-white" />
                    ) : null}
                  </button>
                );
              })}
            </div>

            {needsLeadCard ? (
              <div className="space-y-3.5">
                <Field label="Название бизнеса">
                  <TextInput
                    value={businessName}
                    onChange={(event) => setBusinessName(event.target.value)}
                    maxLength={160}
                    placeholder="Как называется бизнес"
                  />
                </Field>
                <Field
                  label="Ниша бизнеса"
                  hint="Обязательно: барбершоп, кофейня, автосервис, стоматология…"
                >
                  <TextInput
                    value={niche}
                    onChange={(event) => setNiche(event.target.value)}
                    maxLength={120}
                    placeholder="Ниша"
                  />
                </Field>
                {result === "DEMO" ? (
                  <>
                    <Field
                      label="Телефон, по которому найти бизнес"
                      hint="По нему администратор найдёт карточку в мессенджере"
                    >
                      <TextInput
                        value={searchPhone}
                        onChange={(event) => setSearchPhone(event.target.value)}
                        inputMode="tel"
                        placeholder="+7..."
                      />
                    </Field>
                    <Field label="Мессенджер">
                      <Segmented
                        options={MESSENGERS.map((item) => ({ value: item.value, label: item.label }))}
                        value={messenger ?? "TELEGRAM"}
                        onChange={(value) => setMessenger(value)}
                        className="mt-1"
                      />
                    </Field>
                    <Field label="Контакт в мессенджере" hint="Номер, @username или ссылка">
                      <TextInput
                        value={messengerContact}
                        onChange={(event) => setMessengerContact(event.target.value)}
                        maxLength={160}
                        placeholder="@username"
                      />
                    </Field>
                    <Field label="ЛПР" hint="Необязательно">
                      <TextInput
                        value={contactPerson}
                        onChange={(event) => setContactPerson(event.target.value)}
                        maxLength={160}
                        placeholder="Имя и должность"
                      />
                    </Field>
                  </>
                ) : null}
              </div>
            ) : null}

            <Field label="Заметка о звонке" hint="Необязательно">
              <TextArea
                value={note}
                onChange={(event) => setNote(event.target.value)}
                maxLength={1500}
                className="min-h-[90px]"
                placeholder={
                  result === "DEMO"
                    ? "О чём договорились"
                    : result === "CALLBACK"
                      ? "Когда перезвонить и о чём договорились"
                      : result === "REFUSED"
                        ? "Почему отказался"
                        : "Когда перезвонить"
                }
              />
            </Field>

            <p className="flex items-center gap-1.5 text-[11.5px] leading-snug text-chrome-600">
              <PhoneOff className="h-3.5 w-3.5 shrink-0" />
              «Не ответил» и «Отказался» сразу закрывают лид, «Демо» и «Перезвонить» —
              активные. Номер исчезает из базы.
            </p>
          </div>
        ) : null}
      </Sheet>
    </div>
  );
}
