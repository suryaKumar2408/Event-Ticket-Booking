import bcrypt from "bcrypt";
import jwt, { type SignOptions } from "jsonwebtoken";
import { prisma } from "../db/prisma.js";

const passwordRounds = 12;

type Registration = {
  name: string;
  email: string;
  password: string;
};

export async function registerUser({ name, email, password }: Registration) {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("JWT_SECRET is required to issue authentication tokens");
  }

  const expiresIn = (process.env.JWT_EXPIRES_IN ??
    "1h") as SignOptions["expiresIn"];
  const passwordHash = await bcrypt.hash(password, passwordRounds);

  try {
    const user = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash,
        role: "USER",
      },
      select: {
        id: true,
        name: true,
        role: true,
      },
    });

    const token = jwt.sign({ role: user.role }, secret, {
      subject: user.id,
      expiresIn,
    });

    return { token, user };
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      const conflict = new Error(
        "An account with this email already exists",
      ) as Error & {
        code: string;
        status: number;
      };
      conflict.code = "EMAIL_ALREADY_REGISTERED";
      conflict.status = 409;
      throw conflict;
    }

    throw error;
  }
}
