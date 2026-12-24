export type Role = "NEW" | "ADMIN" | "EXECUTOR" | "MANAGER";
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
  channel_configured: boolean;
  leads_review: number;
  leads_active: number;
  leads_success: number;
  leads_closed: number;
  base_contacts: number;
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
  base_count: number;
  leads_active: number;
  leads_success: number;
  leads_closed: number;
  plan: ManagerPlan;
  plan_today: PlanDay;
  plan_week: PlanDay[];
  points: number;
  rating: ManagerRating;
}

export type LeadPeriod = "week" | "month" | "all";

export interface LeadStatsTotals {
  calls: number;
  demos: number;
  callbacks: number;
  review: number;
  active: number;
  success: number;
  closed: number;
  deal_amount: number;
  commission: number;
  points: number;
}

export interface ManagerPlan {
  manager_id: number;
  calls: number;
  demos: number;
  successes: number;
  calls_auto: number;
  demos_auto: number;
  successes_auto: number;
  calls_override: number | null;
  demos_override: number | null;
  successes_override: number | null;
  is_custom: boolean;
}

export interface PlanDay {
  date: string;
  label: string;
  calls_plan: number;
  calls_fact: number;
  demos_plan: number;
  demos_fact: number;
  successes_plan: number;
  successes_fact: number;
  is_today: boolean;
}

export interface RatingEntry {
  manager: UserBrief;
  points: number;
  calls: number;
  demos: number;
  success: number;
}

export interface ManagerRating {
  rank: number;
  total: number;
  points: number;
  leaders: RatingEntry[];
}

export interface ManagerLeadStats {
  manager: UserBrief;
  calls: number;
  demos: number;
  callbacks: number;
  review: number;
  active: number;
  success: number;
  closed: number;
  deal_amount: number;
  commission: number;
  points: number;
  last_lead_at: string | null;
  plan: ManagerPlan;
}

export interface AdminLeadStats {
  period: LeadPeriod;
  totals: LeadStatsTotals;
  managers: ManagerLeadStats[];
}

export interface ReferralLink {
  manager: User;
  invited: User[];
}

export type LeadStatus = "REVIEW" | "ACTIVE" | "SUCCESS" | "CLOSED";
export type CallResult = "NO_ANSWER" | "REFUSED" | "CALLBACK" | "DEMO";
export type Messenger = "MAX" | "TELEGRAM" | "WHATSAPP";

export interface PhoneContact {
  id: number;
  phone: string;
  business_name: string;
  address: string | null;
  created_at: string;
}

export interface PhoneContactList {
  items: PhoneContact[];
  total: number;
  page: number;
  page_size: number;
  pages: number;
}

export interface BaseManagerEntry {
  manager: UserBrief;
  count: number;
  blocked: boolean;
  last_created_at: string | null;
}

export interface AdminBase {
  total: number;
  managers: BaseManagerEntry[];
}

export interface Lead {
  id: number;
  business_name: string;
  niche: string | null;
  phone: string;
  address: string | null;
  contact_person: string | null;
  note: string | null;
  result: CallResult;
  result_label: string;
  messenger: Messenger | null;
  messenger_label: string | null;
  messenger_contact: string | null;
  negotiating: boolean;
  status: LeadStatus;
  status_label: string;
  deal_amount: number | null;
  deal_comment: string | null;
  commission_amount: number | null;
  commission_percent: number;
  status_changed_at: string | null;
  created_at: string;
  owner: UserBrief | null;
}

export interface LeadCounts {
  review: number;
  active: number;
  success: number;
  closed: number;
  active_demo: number;
  active_callback: number;
}

export interface LeadList {
  items: Lead[];
  total: number;
  page: number;
  page_size: number;
  pages: number;
  counts: LeadCounts;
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

export interface AppSettings {
  referral_percent: number;
  max_referral_percent: number;
  bot_username: string;
  channel_id: string;
  channel_configured: boolean;
  webapp_url: string;
  admins_count: number;
}

export interface ActivityTypeOption {
  value: string;
  title: string;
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
