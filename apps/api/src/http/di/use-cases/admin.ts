import { asClass, Lifetime, type NameAndRegistrationPair } from 'awilix';

import { ListAdminUsersUseCase } from '#src/use-cases/admin/ListAdminUsersUseCase.js';

import type { Cradle } from '../types.js';

export const admin = {
  listAdminUsersUseCase: asClass(ListAdminUsersUseCase, { lifetime: Lifetime.TRANSIENT }),
} satisfies NameAndRegistrationPair<Cradle>;
