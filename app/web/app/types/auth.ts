export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  meta?: PaginationMeta;
  errors?: unknown;
}

export interface RoleSummary {
  id: string;
  name: string;
  label: string;
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  avatarUrl?: string | null;
  isActive?: boolean;
  role: RoleSummary;
  permissions: string[];
}

export interface PermissionItem {
  id: string;
  key: string;
  group: string;
  description: string | null;
}

export interface PermissionGroup {
  group: string;
  permissions: PermissionItem[];
}

export interface RoleItem {
  id: string;
  name: string;
  label: string;
  description: string | null;
  isSystem: boolean;
  isDefault: boolean;
  _count: { users: number };
  permissions: PermissionItem[];
}

export interface PlanSummary {
  id: string;
  slug: string;
  name: string;
  maxPlaces: number | null;
  maxAttachmentsPerPlace: number;
  priceCents?: number;
  isDefault?: boolean;
  isActive?: boolean;
  _count?: {
    users: number;
  };
}

export interface AdminUserItem {
  id: string;
  email: string;
  name: string;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  customMaxPlaces: number | null;
  customMaxAttachmentsPerPlace: number | null;
  role: RoleSummary;
  plan: PlanSummary | null;
  _count?: {
    places: number;
  };
}
