import type { Movie } from "@/types/database";

export interface EntryProfile {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
  avatarSignedUrl?: string | null;
  accent_color: string | null;
}

export interface DiaryRatingView {
  id: string;
  entry_id: string;
  user_id: string;
  score: number | null;
  note: string | null;
  updated_at: string;
  profile: EntryProfile | null;
  isHidden: boolean;
}

export interface RawRatingRecord {
  id: string;
  entry_id: string;
  user_id: string;
  score: number | string;
  note: string | null;
  updated_at: string;
  profile?: EntryProfile | EntryProfile[] | null;
  profiles?: EntryProfile | EntryProfile[] | null;
}

export interface RawEntryPhotoRecord {
  id: string;
  entry_id: string;
  storage_path: string;
  caption: string | null;
  created_at: string;
}

export interface DiaryEntryPhoto {
  id: string;
  entry_id: string;
  storage_path: string;
  caption: string | null;
  created_at: string;
  signedUrl: string | null;
}

export interface RawEntryRecord {
  id: string;
  movie_id: string;
  watched_on: string;
  watched_where: string | null;
  occasion: string | null;
  shared_note: string | null;
  blind_rating: boolean;
  created_by: string;
  created_at: string;
  updated_at: string;
  movie?: Movie | Movie[] | null;
  movies?: Movie | Movie[] | null;
  ratings?: RawRatingRecord[] | null;
  entry_photos?: RawEntryPhotoRecord[] | null;
}

export interface DiaryEntry {
  id: string;
  movie_id: string;
  watched_on: string;
  watched_where: string | null;
  occasion: string | null;
  shared_note: string | null;
  blind_rating: boolean;
  created_by: string;
  created_at: string;
  updated_at: string;
  movie: Movie;
  myRating: DiaryRatingView | null;
  partnerRating: DiaryRatingView | null;
  ratings: DiaryRatingView[];
  averageScore: number | null;
  scoreDifference: number | null;
  photos?: DiaryEntryPhoto[];
  posterSignedUrl?: string | null;
  ownerUserId?: string | null;
  partnerUserId?: string | null;
  ownerProfile?: EntryProfile | null;
  partnerProfile?: EntryProfile | null;
}

export interface TimelineQueryParams {
  page?: number;
  pageSize?: number;
  q?: string;
  year?: number;
  genre?: string;
  minScore?: number;
  maxScore?: number;
}

export interface TimelineEntriesResult {
  entries: DiaryEntry[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
  currentUserId: string;
  availableYears: number[];
  availableGenres: string[];
}

export interface OnThisDayEntry {
  entry: DiaryEntry;
  yearsAgo: number;
}

export interface HomeDiaryQueryParams extends TimelineQueryParams {
  monthDay?: string;
}

export interface HomeDiaryData {
  timeline: TimelineEntriesResult;
  onThisDayEntries: OnThisDayEntry[];
}
