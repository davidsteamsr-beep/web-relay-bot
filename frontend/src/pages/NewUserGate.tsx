import { useCommunity } from "../lib/community";
import { CommunityError, CommunityLoading, CommunityPage } from "./CommunityPage";
import { PendingPage } from "./PendingPage";

/**
 * Ветка «Новых»: пока нет членства в канале — лендинг с заявкой,
 * после одобрения — экран ожидания роли.
 */
export function NewUserGate() {
  return <><span className="coin-dock onboarding-coin" aria-hidden/><Community /></>;
}

function Community() {
  const { data, status, refreshing, reload } = useCommunity();

  if (status === "loading") return <CommunityLoading />;
  if (status === "error" || !data) return <CommunityError onRetry={() => void reload()} />;
  if (data.membership === "member") return <PendingPage />;

  return <CommunityPage data={data} refreshing={refreshing} onRefresh={reload} />;
}
