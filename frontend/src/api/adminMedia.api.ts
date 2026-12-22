import { apiRequest } from './httpClient';

export type MediaFolder = 'mindmaps' | 'lessons' | 'questions' | 'videos' | 'banners';
export type MediaContentType =
  | 'image/png'
  | 'image/webp'
  | 'image/svg+xml'
  | 'application/pdf'
  | 'video/mp4';

export interface PresignMediaPayload {
  filename: string;
  content_type: MediaContentType;
  folder: MediaFolder;
  size_bytes: number;
}

export interface PresignMediaResponse {
  upload_url: string;
  public_url: string;
  object_key: string;
  expires_in_seconds: number;
}

export function requestMediaPresign(payload: PresignMediaPayload): Promise<PresignMediaResponse> {
  return apiRequest<PresignMediaResponse>('/admin/media/presign', {
    method: 'POST',
    body: payload,
  });
}
