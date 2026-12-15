import {
  Bot,
  Globe,
  Hash,
  Info,
  MessageSquare,
  Percent,
  Save,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { useEffect, useState } from "react";
import {
  Badge,
  Button,
  Card,
  ErrorState,
  Field,
  PageHeader,
  SectionHeader,
  Spinner,
  TextInput,
} from "../../components/ui";
import { api, extractErrorMessage } from "../../lib/api";
import { formatNumber, formatPercent } from "../../lib/format";
import { useApi } from "../../lib/useApi";
import { useToast } from "../../store/ToastContext";

export function AdminSettings() {
  const toast = useToast();
  const { data, loading, error, refresh, setData } = useApi(() => api.settings(), []);
  const [percent, setPercent] = useState("10");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (data) setPercent(String(data.referral_percent));
  }, [data]);

  const numericPercent = Number(percent.replace(",", "."));
  const valid =
    Number.isFinite(numericPercent) &&
    numericPercent >= 0 &&
    numericPercent <= (data?.max_referral_percent ?? 10);

  const save = async () => {
    if (!valid) return;
    setSaving(true);
    try {
      const updated = await api.updateSettings(numericPercent);
      setData(updated);
      setPercent(String(updated.referral_percent));
      toast.success("Ставка сохранена", `Реферальная комиссия — ${formatPercent(updated.referral_percent)}`);
    } catch (reason) {
      toast.error("Не удалось сохранить", extractErrorMessage(reason));
    } finally {
      setSaving(false);
    }
  };

  if (loading && !data) {
    return (
      <div>
        <PageHeader title="Настройки" />
        <div className="flex justify-center py-16">
          <Spinner className="h-6 w-6" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div>
        <PageHeader title="Настройки" />
        <ErrorState message={error ?? "Не удалось загрузить настройки"} onRetry={refresh} />
      </div>
    );
  }

  return (
    <div>
      <PageHeader title="Настройки" subtitle="Ставка и окружение" />

      <Card className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/[0.07]">
              <Percent className="h-4 w-4 text-chrome-200" />
            </span>
            <div>
              <p className="text-[15px] font-medium text-white">Реферальная ставка</p>
              <p className="mt-0.5 text-[12px] text-chrome-500">
                Максимум {formatPercent(data.max_referral_percent)}
              </p>
            </div>
          </div>
          <Badge tone="silver">{formatPercent(data.referral_percent)}</Badge>
        </div>

        <Field
          label="Процент от суммы сделки"
          hint={
            valid
              ? `Комиссия с 100 000 ₽ составит ${((100000 * numericPercent) / 100).toLocaleString("ru-RU")} ₽`
              : `Допустимое значение — от 0 до ${data.max_referral_percent}%`
          }
          error={!valid ? "Некорректный процент" : null}
          className="mt-5"
        >
          <div className="flex items-center gap-2">
            <TextInput
              inputMode="decimal"
              value={percent}
              onChange={(event) => setPercent(event.target.value)}
              className="text-[18px] font-semibold"
            />
            <span className="text-[18px] font-semibold text-chrome-500">%</span>
          </div>
        </Field>

        <div className="mt-3 grid grid-cols-3 gap-1.5">
          {[5, 10].map((value) => (
            <Button
              key={value}
              variant="ghost"
              size="sm"
              onClick={() => setPercent(String(value))}
            >
              {value}%
            </Button>
          ))}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setPercent(String(data.max_referral_percent))}
          >
            Максимум
          </Button>
        </div>

        <Button
          full
          className="mt-4"
          loading={saving}
          disabled={!valid || numericPercent === data.referral_percent}
          onClick={() => void save()}
          icon={<Save className="h-4 w-4" />}
        >
          Сохранить ставку
        </Button>
      </Card>

      <section className="mt-5">
        <SectionHeader title="Окружение" />
        <Card className="divide-y divide-white/[0.06] p-1.5">
          <SettingRow
            icon={Bot}
            label="Telegram-бот"
            value={data.bot_username ? `@${data.bot_username}` : "не задан"}
            warning={!data.bot_username}
          />
          <SettingRow
            icon={Hash}
            label="Приватный канал"
            value={data.channel_id || "не задан"}
            warning={!data.channel_configured}
          />
          <SettingRow
            icon={MessageSquare}
            label="Топик «Отчёты»"
            value={
              data.reports_configured
                ? `тема #${data.reports_topic_id}${
                    data.reports_chat_id ? ` · ${data.reports_chat_id}` : ""
                  }`
                : "не настроен"
            }
            warning={!data.reports_configured}
          />
          <SettingRow
            icon={Sparkles}
            label="Премиум-реакции лидов"
            value={
              data.lead_custom_emoji_count > 0
                ? `${data.lead_custom_emoji_count} из 3`
                : "обычные эмодзи"
            }
            warning={false}
          />
          <SettingRow icon={Globe} label="Mini App URL" value={data.webapp_url || "не задан"} />
          <SettingRow
            icon={Users}
            label="Администраторы"
            value={`${formatNumber(data.admins_count)} из 2`}
          />
        </Card>
      </section>

      <div className="mt-5 flex items-start gap-2.5 rounded-2xl bg-white/[0.04] p-3.5">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-chrome-500" />
        <p className="text-[12px] leading-snug text-chrome-500">
          Бот, канал, топик «Отчёты» и ADMIN_IDS задаются на сервере. Ставка применяется к новым
          начислениям.
        </p>
      </div>

      <div className="mt-6 flex items-center justify-center gap-1.5 text-[10px] uppercase tracking-[0.18em] text-chrome-700">
        <ShieldCheck className="h-3 w-3" />
        server-side validation
      </div>
    </div>
  );
}

function SettingRow({
  icon: Icon,
  label,
  value,
  warning,
}: {
  icon: typeof Bot;
  label: string;
  value: string;
  warning?: boolean;
}) {
  return (
    <div className="flex items-center gap-3 px-2.5 py-3">
      <Icon className="h-[18px] w-[18px] shrink-0 text-chrome-500" strokeWidth={1.8} />
      <p className="flex-1 text-[15px] text-white">{label}</p>
      <p
        className={
          warning
            ? "max-w-[55%] truncate text-[13px] font-medium text-[#ffd60a]"
            : "max-w-[55%] truncate text-[13px] font-medium text-chrome-400"
        }
      >
        {value}
      </p>
    </div>
  );
}
