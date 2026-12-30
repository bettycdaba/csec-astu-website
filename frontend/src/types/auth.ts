export type AdminRole = 'content_admin' | 'super_admin';

export type AdminUserView = {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type AuthSessionResponse = {
  user: AdminUserView;
  csrfToken: string;
};

export type UpdateAdminUserInput = {
  role?: AdminRole;
  isActive?: boolean;
};
