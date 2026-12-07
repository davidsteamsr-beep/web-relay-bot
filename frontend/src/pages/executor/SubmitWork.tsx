import { motion } from "framer-motion";
import {
  CheckCircle2,
  FileText,
  Image as ImageIcon,
  Link2,
  Loader2,
  Paperclip,
  Send,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Badge,
  Button,
  Card,
  Field,
  PageHeader,
  SectionHeader,
  TextArea,
  TextInput,
} from "../../components/ui";
import { api, ApiError, extractErrorMessage } from "../../lib/api";
import { cn } from "../../lib/cn";
import { haptic } from "../../lib/telegram";
import { useToast } from "../../store/ToastContext";

const MAX_MB = 20;

function humanSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} КБ`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} МБ`;
}

export function SubmitWork() {
  const navigate = useNavigate();
  const toast = useToast();
  const inputRef = useRef<HTMLInputElement>(null);

  const [description, setDescription] = useState("");
  const [link, setLink] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const previewUrl = useMemo(
    () => (file && file.type.startsWith("image/") ? URL.createObjectURL(file) : ""),
    [file],
  );
  useEffect(
    () => () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    },
    [previewUrl],
  );

  const descLength = description.trim().length;
  const linkValid = !link.trim() || /^https?:\/\/\S+/i.test(link.trim());
  const hasMedia = Boolean(file) || Boolean(link.trim());
  const canSubmit = descLength >= 5 && hasMedia && linkValid && !submitting;

  const pickFile = (candidate: File | null) => {
    if (!candidate) return;
    if (candidate.size > MAX_MB * 1024 * 1024) {
      toast.error("Файл слишком большой", `Максимум ${MAX_MB} МБ`);
      return;
    }
    haptic("light");
    setFile(candidate);
  };

  const submit = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    try {
      const form = new FormData();
      form.append("description", description.trim());
      if (link.trim()) form.append("link_url", link.trim());
      if (file) form.append("file", file);
      await api.submitPublication(form);
      haptic("success");
      toast.success("Работа отправлена", "Публикация появилась в приватном канале");
      setDescription("");
      setLink("");
      setFile(null);
      navigate("/publications");
    } catch (reason) {
      haptic("error");
      const message =
        reason instanceof ApiError && reason.status === 502
          ? "Telegram отклонил публикацию. Проверьте, что бот — админ канала."
          : extractErrorMessage(reason);
      toast.error("Не удалось отправить", message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <PageHeader
        eyebrow="Новая работа"
        title="Отправить работу"
        subtitle="Публикация уйдёт в приватный канал от вашего имени"
      />

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="space-y-4"
      >
        <Card className="p-4">
          <Field
            label="Описание работы"
            hint={`${descLength}/3500 · минимум 5 символов`}
            error={descLength > 0 && descLength < 5 ? "Слишком короткое описание" : null}
          >
            <TextArea
              value={description}
              maxLength={3500}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Что за проект, для кого, что сделано. Чем конкретнее — тем полезнее команде."
              className="min-h-[150px]"
            />
          </Field>
        </Card>

        <section>
          <SectionHeader title="Медиа" />
          <input
            ref={inputRef}
            type="file"
            accept="image/*,video/*,.pdf,.zip,.rar,.7z,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.fig,.psd,.ai,.sketch,.svg"
            className="hidden"
            onChange={(event) => {
              pickFile(event.target.files?.[0] ?? null);
              event.target.value = "";
            }}
          />

          {file ? (
            <div className="liquid-card overflow-hidden">
              {previewUrl ? (
                <div className="relative h-44 w-full overflow-hidden border-b border-white/[0.06] bg-black">
                  <img src={previewUrl} alt="" className="h-full w-full object-cover opacity-90" />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/40 to-transparent" />
                </div>
              ) : null}
              <div className="flex items-center gap-3 p-3.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.04]">
                  {file.type.startsWith("image/") ? (
                    <ImageIcon className="h-4 w-4 text-chrome-300" />
                  ) : (
                    <FileText className="h-4 w-4 text-chrome-300" />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12.5px] font-medium text-chrome-100">{file.name}</p>
                  <p className="text-[10.5px] text-chrome-600">
                    {humanSize(file.size)} · {file.type || "файл"}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Удалить файл"
                  onClick={() => setFile(null)}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/[0.08] text-chrome-400 transition hover:border-red-400/30 hover:text-red-200"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="group flex w-full flex-col items-center justify-center rounded-3xl border border-dashed border-white/[0.12] bg-white/[0.012] px-6 py-9 text-center transition hover:border-white/[0.24] hover:bg-white/[0.03]"
            >
              <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-white/[0.08] bg-gradient-to-b from-white/[0.08] to-transparent transition group-hover:scale-105">
                <UploadCloud className="h-5 w-5 text-chrome-300" />
              </span>
              <span className="text-[13px] font-medium text-chrome-100">Прикрепить файл</span>
              <span className="mt-1 text-[10.5px] leading-relaxed text-chrome-600">
                Изображение, видео или документ · до {MAX_MB} МБ
              </span>
            </button>
          )}
        </section>

        <Card className="p-4">
          <Field
            label="Ссылка на проект"
            hint="Необязательно, если прикреплён файл"
            error={!linkValid ? "Ссылка должна начинаться с http:// или https://" : null}
          >
            <div className="relative">
              <Link2 className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-chrome-600" />
              <TextInput
                value={link}
                onChange={(event) => setLink(event.target.value)}
                placeholder="https://"
                inputMode="url"
                autoCapitalize="off"
                autoCorrect="off"
                className="pl-10"
              />
            </div>
          </Field>
        </Card>

        <div
          className={cn(
            "flex items-center gap-2 rounded-2xl border px-3.5 py-2.5 text-[11px]",
            hasMedia
              ? "border-emerald-300/15 bg-emerald-400/[0.05] text-emerald-200/80"
              : "border-white/[0.07] bg-white/[0.02] text-chrome-500",
          )}
        >
          {hasMedia ? (
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
          ) : (
            <Paperclip className="h-3.5 w-3.5 shrink-0" />
          )}
          {hasMedia ? "Медиа прикреплено — можно отправлять" : "Добавьте файл или ссылку на работу"}
        </div>

        <Button
          full
          size="lg"
          disabled={!canSubmit}
          onClick={() => void submit()}
          icon={submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        >
          {submitting ? "Публикуем…" : "Отправить в канал"}
        </Button>

        <div className="flex items-start gap-2.5 rounded-2xl border border-white/[0.05] bg-white/[0.012] p-3.5">
          <Badge tone="outline" className="shrink-0">
            важно
          </Badge>
          <p className="text-[10.5px] leading-relaxed text-chrome-500">
            Если Telegram недоступен, работа не сохранится — повторите отправку. Проверьте, что бот
            добавлен администратором в приватный канал.
          </p>
        </div>
      </motion.div>
    </div>
  );
}
