import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { ApiError, api, setReauthHandler, setToken } from "../lib/api";
import { getInitData } from "../lib/telegram";
import type { Role, User } from "../lib/types";

type AuthStatus = "loading" | "ready" | "error";

interface AuthContextValue {
  status: AuthStatus;
  user: User | null;
  referralLink: string;
  roleTitle: string;
  botUsername: string;
  error: string | null;
  retry: () => void;
  refreshMe: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const DEV_TELEGRAM_ID = import.meta.env.VITE_DEV_AUTH_TELEGRAM_ID;
const DEV_SECRET = import.meta.env.VITE_DEV_AUTH_SECRET;

function resolveErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 0) return "Сервер недоступен. Проверьте интернет и попробуйте снова.";
    return error.message;
  }
  return "Не удалось авторизоваться. Откройте приложение через Telegram.";
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [user, setUser] = useState<User | null>(null);
  const [referralLink, setReferralLink] = useState("");
  const [roleTitle, setRoleTitle] = useState("");
  const [botUsername, setBotUsername] = useState("");
  const [error, setError] = useState<string | null>(null);
  const mounted = useRef(true);

  const authenticate = useCallback(async (silent = false) => {
    if (!silent) {
      setStatus("loading");
      setError(null);
    }
    try {
      const initData = getInitData();
      const response = initData
        ? await api.authTelegram(initData)
        : DEV_TELEGRAM_ID && DEV_SECRET
          ? await api.authDev(Number(DEV_TELEGRAM_ID), DEV_SECRET)
          : await Promise.reject(
              new ApiError("Приложение доступно только внутри Telegram. Откройте его через бота.", 401),
            );

      setToken(response.access_token);
      if (!mounted.current) return;
      setUser(response.user);
      setReferralLink(response.referral_link);
      setRoleTitle(
        { ADMIN: "Администратор", EXECUTOR: "Исполнитель", MANAGER: "Менеджер" }[
          response.user.role as Role
        ],
      );
      setStatus("ready");
      setError(null);
    } catch (reason) {
      if (!mounted.current) return;
      setToken(null);
      setStatus("error");
      setError(resolveErrorMessage(reason));
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    void authenticate(false);
    return () => {
      mounted.current = false;
    };
  }, [authenticate]);

  useEffect(() => {
    setReauthHandler(async () => {
      await authenticate(true);
    });
    return () => setReauthHandler(null);
  }, [authenticate]);

  const refreshMe = useCallback(async () => {
    const result = await api.me();
    setUser(result.user);
    setReferralLink(result.referral_link);
    setRoleTitle(result.role_title);
    setBotUsername(result.bot_username);
  }, []);

  useEffect(() => {
    if (status !== "ready") return;
    api
      .me()
      .then((result) => {
        setUser(result.user);
        setReferralLink(result.referral_link);
        setRoleTitle(result.role_title);
        setBotUsername(result.bot_username);
      })
      .catch(() => undefined);
  }, [status]);

  const retry = useCallback(() => {
    void authenticate(false);
  }, [authenticate]);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      referralLink,
      roleTitle,
      botUsername,
      error,
      retry,
      refreshMe,
    }),
    [status, user, referralLink, roleTitle, botUsername, error, retry, refreshMe],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth должен использоваться внутри AuthProvider");
  return context;
}
