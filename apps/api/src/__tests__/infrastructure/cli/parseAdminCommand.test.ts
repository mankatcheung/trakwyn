import { describe, it, expect } from 'vitest';
import { parseAdminCommand } from '#src/infrastructure/cli/parseAdminCommand.js';

describe('parseAdminCommand', () => {
  it('parses valid set admin command', () => {
    expect(parseAdminCommand(['set', '--email', 'a@b.com', '--role', 'admin'])).toEqual({
      kind: 'set',
      email: 'a@b.com',
      role: 'admin',
    });
  });

  it('parses valid set user command', () => {
    expect(parseAdminCommand(['set', '--email', 'a@b.com', '--role', 'user'])).toEqual({
      kind: 'set',
      email: 'a@b.com',
      role: 'user',
    });
  });

  it('rejects missing command, unknown command, missing flags, and invalid role', () => {
    expect(() => parseAdminCommand([])).toThrow('Missing command');
    expect(() => parseAdminCommand(['promote'])).toThrow('Unknown command "promote"');
    expect(() => parseAdminCommand(['set', '--role', 'admin'])).toThrow('set needs --email');
    expect(() => parseAdminCommand(['set', '--email', 'a@b.com'])).toThrow('set needs --role');
    expect(() => parseAdminCommand(['set', '--email', 'a@b.com', '--role', 'superadmin'])).toThrow(
      '--role must be admin or user',
    );
  });
});
