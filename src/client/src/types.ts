export const BookingStatus = {
  Confirmed: 1,
  Cancelled: 2,
} as const;

export type BookingStatusValue = (typeof BookingStatus)[keyof typeof BookingStatus];

export const SpaceType = {
  MeetingRoom: 1,
  Desk: 2,
} as const;

export type SpaceTypeValue = (typeof SpaceType)[keyof typeof SpaceType];

export interface UserProfile {
  userId: string;
  userNumber: number;
  userName: string;
  email: string | null;
  firstName: string | null;
  lastName: string | null;
  displayName: string | null;
  roles: string[];
  isAdmin?: boolean;
}

export interface AuthenticationResult {
  accessToken: string;
  expiresAtUtc: string;
  user: UserProfile;
}

export interface RoomDto {
  id: string;
  name: string;
  location: string | null;
  capacity: number;
  isActive: boolean;
  type: SpaceTypeValue;
  zone: string | null;
  mapX: number | null;
  mapY: number | null;
}

export interface BookingDto {
  id: string;
  roomId: string;
  roomName: string | null;
  userId: string;
  title: string;
  startUtc: string;
  endUtc: string;
  status: BookingStatusValue;
  createdUtc: string;
  cancelledUtc: string | null;
}

export interface RoomSlotDto {
  bookingId: string;
  roomId: string;
  userId: string;
  startUtc: string;
  endUtc: string;
  title: string | null;
}

export interface ProblemDetails {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  errors?: Record<string, string[]> | string[];
  roomId?: string;
  startUtc?: string;
  endUtc?: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  displayName?: string | null;
}

export interface AdminUpdateUserPayload {
  email: string;
  firstName: string;
  lastName: string;
  isAdmin: boolean;
}

export interface CreateRoomPayload {
  name: string;
  capacity: number;
  location: string | null;
  type: SpaceTypeValue;
  zone: string | null;
  mapX: number | null;
  mapY: number | null;
}

export interface UpdateRoomPayload {
  name: string;
  capacity: number;
  location: string | null;
  type: SpaceTypeValue;
  zone: string | null;
  mapX: number | null;
  mapY: number | null;
}

export interface CreateBookingPayload {
  roomId: string;
  title: string;
  startUtc: string;
  endUtc: string;
  onBehalfOfUserId?: string | null;
}

export interface RescheduleBookingPayload {
  startUtc: string;
  endUtc: string;
  title?: string | null;
}
