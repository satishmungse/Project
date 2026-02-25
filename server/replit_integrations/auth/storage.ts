import { users, type User, type UpsertUser } from "@shared/models/auth";
import { userRoles } from "@shared/schema";
import { db } from "../../db";
import { eq } from "drizzle-orm";

export interface IAuthStorage {
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  upsertUser(user: UpsertUser): Promise<User>;
}

class AuthStorage implements IAuthStorage {
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user;
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    const existingUser = userData.id ? await this.getUser(userData.id) : undefined;

    const [user] = await db
      .insert(users)
      .values(userData)
      .onConflictDoUpdate({
        target: users.id,
        set: {
          ...userData,
          updatedAt: new Date(),
        },
      })
      .returning();

    if (!existingUser && userData.id) {
      const allUsers = await db.select().from(users);
      if (allUsers.length === 1) {
        await db.insert(userRoles).values({ userId: userData.id, role: "admin" }).onConflictDoNothing();
        console.log(`Auto-assigned admin role to first user: ${userData.id}`);
      }
    }

    return user;
  }
}

export const authStorage = new AuthStorage();
