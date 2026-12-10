import { builder } from '#src/http/schema/builder.js';

export const UserRoleEnum = builder.enumType('UserRole', {
  values: {
    user: { value: 'user' },
    admin: { value: 'admin' },
  },
});
