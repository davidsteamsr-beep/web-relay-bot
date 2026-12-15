export type Role = "NEW" | "ADMIN" | "EXECUTOR" | "MANAGER";
export type TransactionStatus = "PENDING" | "PAID";
export type MediaType = "PHOTO" | "VIDEO" | "DOCUMENT" | "LINK";
export type Money = number | string;

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
  pages: number;
}

export interface UserBrief {
  id: number;
  telegram_id: number | null;
  username: string | null;
  first_name: string | null;
  last_name: string | null;
  photo_url: string | null;
}

export interface User extends UserBrief {
  role: Role;
  referrer_id: number | null;
  is_blocked: boolean;
  created_at: string;
  last_seen_at: string | null;
  referrals_count: number;
}

export interface UserDetail extends User {
  referrer: User | null;
  invited: User[];
  publications_count: number;
  deals_count: number;
  earned_total: number;
  pending_total: number;
  referral_link: string;
}

export interface InvitedUser extends User {
  earned_for_referrer: number;
  deals_count: number;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  user: User;
  referral_link: string;
}

export interface MeResponse {
  user: User;
  referral_link: string;
  role_title: string;
  is_admin: boolean;
  bot_username: string;
}

export type CommunityMembership = "none" | "pending" | "member";

export interface CommunityInsideItem {
  icon: string;
  title: string;
  text: string;
}

export interface CommunityInside {
  title: string;
  intro: string;
  items: CommunityInsideItem[];
  footer: string;
}

export interface Community {
  title: string;
  kicker: string;
  meta: string;
  invite_url: string;
  reviews_url: string;
  support_url: string;
  inside: CommunityInside;
  membership: CommunityMembership;
}

export interface DailyPoint {
  date: string;
  label: string;
  actions: number;
  registrations: number;
  publications: number;
  earnings: number;
}

export interface ActivityItem {
  id: number;
  user_id: number | null;
  action_type: string;
  action_title: string;
  details: Record<string, unknown> | null;
  created_at: string;
  user: UserBrief | null;
}

export interface AdminTotals {
  users: number;
  admins: number;
  managers: number;
  executors: number;
  blocked: number;
  invited: number;
  publications: number;
  referral_clicks: number;
  deals: number;
  accrued_total: number;
  paid_total: number;
  pending_total: number;
  referral_percent: number;
  channel_configured: boolean;
}

export interface AdminDashboard {
  totals: AdminTotals;
  weekly: DailyPoint[];
  recent_activity: ActivityItem[];
}

export interface Publication {
  id: number;
  executor_id: number;
  description: string;
  media_type: MediaType;
  link_url: string | null;
  file_id: string | null;
  file_url: string | null;
  channel_message_id: number | null;
  channel_id: number | null;
  created_at: string;
  executor: User | null;
}

export interface ExecutorDashboard {
  publications: number;
  invited: number;
  referral_clicks: number;
  referral_link: string;
  weekly: DailyPoint[];
  recent_publications: Publication[];
}

export interface ManagerEarningPreview {
  id: number;
  amount: number;
  percent: number;
  status: TransactionStatus;
  created_at: string;
  deal_code: string;
  invited_user: {
    id: number;
    username: string | null;
    first_name: string | null;
    last_name: string | null;
  } | null;
}

export interface ManagerDashboard {
  invited_total: number;
  invited_active: number;
  deals: number;
  own_deals: number;
  earned: number;
  pending: number;
  referral_clicks: number;
  referral_link: string;
  weekly: DailyPoint[];
  recent_earnings: ManagerEarningPreview[];
}

export type LeadStatus = "ACTIVE" | "SUCCESS" | "CLOSED";

export interface Lead {
  id: number;
  business_name: string;
  contacts: string[];
  note: string | null;
  status: LeadStatus;
  status_label: string;
  status_reaction: string | null;
  status_changed_at: string | null;
  created_at: string;
  message_url: string | null;
  owner: UserBrief | null;
}

export interface LeadCounts {
  active: number;
  success: number;
  closed: number;
}

export interface LeadList {
  items: Lead[];
  total: number;
  page: number;
  page_size: number;
  pages: number;
  counts: LeadCounts;
}

export interface ReferralTransaction {
  id: number;
  user_id: number;
  invited_user_id: number;
  deal_code: string;
  commission_amount: Money;
  percent: Money;
  amount: Money;
  status: TransactionStatus;
  created_at: string;
  paid_at: string | null;
  note: string | null;
  user: UserBrief | null;
  invited_user: UserBrief | null;
  created_by: UserBrief | null;
}

export interface AccrualResult {
  transaction: ReferralTransaction;
  percent: number;
  amount: number;
  balance_hint: string;
}

export interface ReferralOverview {
  referral_link: string;
  percent: number;
  clicks: number;
  invited_total: number;
  invited_active: number;
  invited: InvitedUser[];
  earned_total: number;
  pending_total: number;
  deals: number;
}

export interface ReferralSummary {
  total_accrued: number;
  paid_total: number;
  pending_total: number;
  deals: number;
  percent: number;
}

export interface AppSettings {
  referral_percent: number;
  max_referral_percent: number;
  bot_username: string;
  channel_id: string;
  channel_configured: boolean;
  reports_chat_id: string;
  reports_topic_id: string;
  reports_configured: boolean;
  lead_success_reactions: string;
  lead_closed_reactions: string;
  lead_custom_emoji_count: number;
  webapp_url: string;
  admins_count: number;
}

export interface ActivityTypeOption {
  value: string;
  title: string;
}

export interface AccrualPayload {
  referrer_id: number;
  invited_user_id: number;
  commission_amount: string | number;
  deal_code?: string;
  payout_now: boolean;
  note?: string;
}

export interface UserCreatePayload {
  telegram_id?: number;
  username?: string;
  role?: Role;
}

export interface UserUpdatePayload {
  role?: Role;
  is_blocked?: boolean;
}

export interface PublicationFilters {
  search?: string;
  executor_id?: number;
  page?: number;
  page_size?: number;
}

export interface UserFilters {
  search?: string;
  role?: Role;
  blocked?: boolean;
  page?: number;
  page_size?: number;
}

export interface ActivityFilters {
  user_id?: number;
  action_type?: string;
  search?: string;
  page?: number;
  page_size?: number;
}
