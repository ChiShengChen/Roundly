import { sqliteTable, integer, text, index } from 'drizzle-orm/sqlite-core';

export const rooms = sqliteTable('rooms', {
  id: text('id').primaryKey(),
  admin: text('admin').notNull(),
  state: text('state').notNull(),
  presence: text('presence').notNull().default('{}'),
  version: integer('version').notNull(),
  expires: integer('expires').notNull(),
}, t=>[index('rooms_expiry').on(t.expires)]);

export const limits = sqliteTable('creation_limits', {
  bucket: text('bucket').primaryKey(),
  n: integer('n').notNull(),
  until: integer('until').notNull()
});
