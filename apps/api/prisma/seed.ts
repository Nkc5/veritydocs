import "dotenv/config";
import bcrypt from "bcryptjs";
import { prisma } from "../src/db";

async function main() {
  const email = "demo@veritydocs.local";
  const passwordHash = await bcrypt.hash("DemoPass123!", 12);
  await prisma.user.upsert({
    where: { email },
    update: {},
    create: {
      email, name: "Demo User", passwordHash,
      workspace: { create: { name: "Demo Workspace" } }
    }
  });
  console.log("Demo account: demo@veritydocs.local / DemoPass123!");
}
main().finally(() => prisma.$disconnect());
