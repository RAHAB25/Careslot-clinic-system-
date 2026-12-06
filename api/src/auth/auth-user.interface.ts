import { Role } from '@prisma/client';

// What the JWT strategy puts on req.user
export interface AuthUser {
  userId: number;
  role: Role;
}