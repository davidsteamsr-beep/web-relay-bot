import { Metal } from "../../components/Studio";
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
        title="Отправить работу"
        right={<Metal name="send" size={52}/>}
        subtitle="Уйдёт в канал от вашего имени"
      />

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="space-y-4"
      >
        <div className="submit-progress" aria-live="polite">
          <span data-ready={descLength >= 5}>01 · Описание</span>
          <span data-ready={hasMedia && linkValid}>02 · Материал</span>
          <span data-ready={canSubmit}>03 · Отправка</span>
        </div>
        <Card className="p-4">
          <Field
            label="Описание"
            hint={`${descLength}/3500`}
            error={descLength > 0 && descLength < 5 ? "Слишком короткое описание" : null}
          >
            <TextArea
              value={description}
              maxLength={3500}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Что за проект и что сделано"
              className="min-h-[110px]"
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
            <div className="liquid-card overflow-hidden rounded-[18px]">
              {previewUrl ? (
                <div className="relative h-44 w-full overflow-hidden bg-black">
                  <img src={previewUrl} alt="" className="h-full w-full object-cover" />
                </div>
              ) : null}
              <div className="flex items-center gap-3 p-3.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/[0.07]">
                  {file.type.startsWith("image/") ? (
                    <ImageIcon className="h-4 w-4 text-chrome-300" />
                  ) : (
                    <FileText className="h-4 w-4 text-chrome-300" />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-medium text-white">{file.name}</p>
                  <p className="text-[12px] text-chrome-500">
                    {humanSize(file.size)} · {file.type || "файл"}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Удалить файл"
                  onClick={() => setFile(null)}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/[0.07] text-chrome-400 transition active:text-[#e1e1e1]"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="optic flex w-full flex-col items-center justify-center rounded-[22px] px-6 py-4 text-center transition active:bg-[#262626]"
            >
              <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-white/[0.07]">
                <UploadCloud className="h-5 w-5 text-chrome-200" />
              </span>
              <span className="text-[15px] font-medium text-white">Прикрепить файл</span>
              <span className="mt-1 text-[12px] text-chrome-500">
                Фото, видео или документ · до {MAX_MB} МБ
              </span>
            </button>
          )}
        </section>

        <Card className="p-4">
          <Field
            label="Ссылка на проект"
            hint="Если не прикреплён файл"
            error={!linkValid ? "Ссылка должна начинаться с http:// или https://" : null}
          >
            <div className="relative">
              <Link2 className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-chrome-500" />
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
            "flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-[13px]",
            hasMedia
              ? "bg-[#e1e1e1]/12 text-[#e1e1e1]"
              : "bg-[#1e1e1e] text-chrome-500",
          )}
        >
          {hasMedia ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <Paperclip className="h-4 w-4 shrink-0" />
          )}
          {hasMedia ? "Медиа прикреплено" : "Добавьте файл или ссылку"}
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

        <p className="text-center text-[12px] leading-snug text-chrome-600">
          Если Telegram недоступен, работа не сохранится.
        </p>
      </motion.div>
    </div>
  );
}
