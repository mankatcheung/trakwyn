import { asClass, Lifetime, type NameAndRegistrationPair } from 'awilix';

import { AdminSetUserPlanUseCase } from '#src/use-cases/admin/AdminSetUserPlanUseCase.js';
import { ListAdminUsersUseCase } from '#src/use-cases/admin/ListAdminUsersUseCase.js';

import type { Cradle } from '../types.js';

export const admin = {
  listAdminUsersUseCase: asClass(ListAdminUsersUseCase, { lifetime: Lifetime.TRANSIENT }),
  adminSetUserPlanUseCase: asClass(AdminSetUserPlanUseCase, { lifetime: Lifetime.TRANSIENT }),
} satisfies NameAndRegistrationPair<Cradle>;
