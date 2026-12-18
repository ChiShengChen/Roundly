import { sqliteTable, integer, text, index } from 'drizzle-orm/sqlite-core';

export const rooms = sqliteTable('rooms', {
  id: text('id').primaryKey(),
  team: text('team_id'),
  admin: text('admin').notNull(),
  state: text('state').notNull(),
  presence: text('presence').notNull().default('{}'),
  version: integer('version').notNull(),
  expires: integer('expires').notNull(),
}, t=>[index('rooms_expiry').on(t.expires),index('rooms_team').on(t.team)]);

export const limits = sqliteTable('creation_limits', {
  bucket: text('bucket').primaryKey(),
  n: integer('n').notNull(),
  until: integer('until').notNull()
});

export const teams = sqliteTable('teams', {
  id: text('id').primaryKey(),
  admin: text('admin').notNull(),
  state: text('state').notNull(),
  presence: text('presence').notNull().default('{}'),
  version: integer('version').notNull()
})
