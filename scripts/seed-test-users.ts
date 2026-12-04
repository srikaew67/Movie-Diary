import { pathToFileURL } from "node:url";

import {
  createClient,
  type SupabaseClient,
  type User,
} from "@supabase/supabase-js";

import type { Database } from "../src/types/database";

/**
 * Creates the auth users used by the live RLS suite and by Playwright auth
 * seeding. Auth users cannot be created from `supabase/seed.sql` because they
 * need passwords and `auth.identities` records, so this script uses the
 * Supabase Admin API with the service-role key.
 *
 * It is idempotent: existing users get their password/email confirmation
 * refreshed and their profiles upserted.
 */

export const TEST_PASSWORD = "MovieDiary-Test-2026!";

export type TestUserKey = "owner" | "partner" | "stranger";

export type TestUserDefinition = {
  readonly accentColor: string;
  readonly displayName: string;
  readonly email: string;
  readonly password: string;
  readonly role: "owner" | "partner" | null;
};

export const TEST_USERS = {
  owner: {
    accentColor: "#C26B4A",
    displayName: "Owner",
    email: "owner@moviediary.test",
    password: TEST_PASSWORD,
    role: "owner",
  },
  partner: {
    accentColor: "#4A7C7C",
    displayName: "Partner",
    email: "partner@moviediary.test",
    password: TEST_PASSWORD,
    role: "partner",
  },
  stranger: {
    accentColor: "#6B7280",
    displayName: "Stranger",
    email: "stranger@moviediary.test",
    password: TEST_PASSWORD,
    role: null,
  },
} as const;

export type SeededUser = {
  email: string;
  id: string;
  password: string;
};

export type SeededUsers = Record<TestUserKey, SeededUser>;

export function createServiceRoleClient(): SupabaseClient<Database> {
  const url =
    process.env.SUPABASE_TEST_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey =
    process.env.SUPABASE_TEST_SERVICE_ROLE_KEY ??
    process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    throw new Error(
      "Missing Supabase URL or service-role key. Set SUPABASE_TEST_URL and " +
        "SUPABASE_TEST_SERVICE_ROLE_KEY (or NEXT_PUBLIC_SUPABASE_URL and " +
        "SUPABASE_SERVICE_ROLE_KEY).",
    );
  }

  return createClient<Database>(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      detectSessionInUrl: false,
      persistSession: false,
    },
  });
}

async function listAllUsers(
  service: SupabaseClient<Database>,
): Promise<User[]> {
  const users: User[] = [];
  const perPage = 200;
  let page = 1;

  for (;;) {
    const { data, error } = await service.auth.admin.listUsers({
      page,
      perPage,
    });

    if (error) {
      throw new Error(`Could not list auth users: ${error.message}`);
    }

    users.push(...data.users);

    if (data.users.length < perPage) {
      break;
    }

    page += 1;
  }

  return users;
}

export async function seedTestUsers(
  service: SupabaseClient<Database> = createServiceRoleClient(),
): Promise<SeededUsers> {
  const existingUsers = await listAllUsers(service);
  const seeded = {} as SeededUsers;

  for (const key of Object.keys(TEST_USERS) as TestUserKey[]) {
    const definition = TEST_USERS[key];
    const existing = existingUsers.find(
      (user) => user.email?.toLowerCase() === definition.email.toLowerCase(),
    );

    let user: User;

    if (existing) {
      const { data, error } = await service.auth.admin.updateUserById(
        existing.id,
        {
          email_confirm: true,
          password: definition.password,
          user_metadata: { display_name: definition.displayName },
        },
      );

      if (error || !data.user) {
        throw new Error(
          `Could not update test user ${definition.email}: ${error?.message}`,
        );
      }

      user = data.user;
    } else {
      const { data, error } = await service.auth.admin.createUser({
        email: definition.email,
        email_confirm: true,
        password: definition.password,
        user_metadata: { display_name: definition.displayName },
      });

      if (error || !data.user) {
        throw new Error(
          `Could not create test user ${definition.email}: ${error?.message}`,
        );
      }

      user = data.user;
      existingUsers.push(user);
    }

    const { error: profileError } = await service.from("profiles").upsert(
      {
        accent_color: definition.accentColor,
        display_name: definition.displayName,
        id: user.id,
      },
      { onConflict: "id" },
    );

    if (profileError) {
      throw new Error(
        `Could not upsert profile for ${definition.email}: ${profileError.message}`,
      );
    }

    seeded[key] = {
      email: definition.email,
      id: user.id,
      password: definition.password,
    };
  }

  return seeded;
}

const isDirectRun =
  typeof process.argv[1] === "string" &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectRun) {
  seedTestUsers()
    .then((users) => {
      console.log("Seeded test auth users and profiles:");
      for (const [key, user] of Object.entries(users)) {
        console.log(`  ${key}: ${user.email} (${user.id})`);
      }
      console.log(`\nPassword for all test users: ${TEST_PASSWORD}`);
    })
    .catch((error: unknown) => {
      console.error("Failed to seed test users:", error);
      process.exitCode = 1;
    });
}
