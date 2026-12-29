export interface User {
  id: number;
  email: string;
  full_name: string;
  role: "user" | "admin" | string;
  is_verified: boolean;
  is_active: boolean;
  created_at: string;
}

export interface Profile {
  id: number;
  user_id: number;
  name: string;
  avatar_url: string;
  is_kids: boolean;
  maturity_rating: string;
  preferred_language: string;
  created_at: string;
}

export interface Genre {
  id: number;
  name: string;
  slug: string;
}

export interface Subtitle {
  id: number;
  language_code: string;
  language_label: string;
  vtt_url: string;
  is_default: boolean;
}

export interface Episode {
  id: number;
  season_id: number;
  episode_number: number;
  title: string;
  description: string;
  runtime_minutes: number;
  thumbnail_url: string;
  intro_start_seconds: number;
  intro_end_seconds: number;
  subtitles: Subtitle[];
}

export interface Season {
  id: number;
  tv_show_id: number;
  season_number: number;
  title: string;
  description?: string | null;
  episodes: Episode[];
}

export interface MediaCard {
  id: number;
  media_type: "movie" | "tv";
  title: string;
  slug: string;
  description: string;
  release_year: number;
  runtime_minutes?: number | null;
  age_rating: string;
  rating: number;
  popularity_score: number;
  is_featured: boolean;
  is_trending: boolean;
  poster_url: string;
  backdrop_url: string;
  trailer_url?: string | null;
  genres: string[];
  progress_percent?: number | null;
  position_seconds?: number | null;
  episode_id?: number | null;
  episode_title?: string | null;
}

export interface MovieDetail {
  id: number;
  media_type: "movie";
  title: string;
  slug: string;
  description: string;
  release_year: number;
  runtime_minutes: number;
  age_rating: string;
  rating: number;
  popularity_score: number;
  poster_url: string;
  backdrop_url: string;
  trailer_url?: string | null;
  cast_list: string[];
  director: string;
  genres: Genre[];
  subtitles: Subtitle[];
  in_watchlist: boolean;
  user_rating?: number | null;
  similar: MediaCard[];
}

export interface TVShowDetail {
  id: number;
  media_type: "tv";
  title: string;
  slug: string;
  description: string;
  release_year: number;
  age_rating: string;
  rating: number;
  popularity_score: number;
  poster_url: string;
  backdrop_url: string;
  trailer_url?: string | null;
  cast_list: string[];
  director: string;
  genres: Genre[];
  seasons: Season[];
  in_watchlist: boolean;
  user_rating?: number | null;
  similar: MediaCard[];
}

export interface HomeRow {
  key: string;
  title: string;
  items: MediaCard[];
}

export interface HomeCatalog {
  featured: MediaCard | null;
  rows: HomeRow[];
}

export interface PlaybackInfo {
  media_type: "movie" | "episode";
  content_id: number;
  title: string;
  subtitle_text?: string | null;
  signed_stream_url: string;
  poster_url: string;
  backdrop_url: string;
  duration_seconds: number;
  resume_position_seconds: number;
  intro_start_seconds: number;
  intro_end_seconds: number;
  subtitles: Subtitle[];
  next_episode_id?: number | null;
  next_episode_title?: string | null;
}

export interface SubscriptionPlan {
  id: number;
  name: string;
  slug: string;
  price_inr: number;
  max_devices: number;
  video_quality: string;
  resolution: string;
  features: string[];
}

export interface Subscription {
  id: number;
  plan: SubscriptionPlan;
  status: string;
  current_period_start?: string | null;
  current_period_end?: string | null;
  cancel_at_period_end: boolean;
}

export interface PaymentRecord {
  id: number;
  amount_inr: number;
  currency: string;
  status: string;
  razorpay_order_id: string;
  razorpay_payment_id?: string | null;
  payment_method: string;
  created_at: string;
}

export interface CheckoutOrder {
  order_id: string;
  amount_inr: number;
  amount_paise: number;
  currency: string;
  key_id: string;
  dev_mode: boolean;
  plan: SubscriptionPlan;
  dev_payment_id?: string | null;
  dev_signature?: string | null;
}
