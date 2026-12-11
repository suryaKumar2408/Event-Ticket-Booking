import bcrypt from "bcrypt";
import jwt, { type SignOptions } from "jsonwebtoken";
import { prisma } from "../db/prisma.js";

const passwordRounds = 12;

type Registration = {
  name: string;
  email: string;
  password: string;
};

type PublicUser = {
  id: string;
  name: string;
  role: "USER" | "ADMIN";
};

function issueToken(user: PublicUser): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("JWT_SECRET is required to issue authentication tokens");
  }

  const expiresIn = (process.env.JWT_EXPIRES_IN ??
    "1h") as SignOptions["expiresIn"];
  return jwt.sign({ role: user.role }, secret, {
    subject: user.id,
    expiresIn,
  });
}

function invalidCredentialsError(): Error & { code: string; status: number } {
  const error = new Error("Invalid email or password") as Error & {
    code: string;
    status: number;
  };
  error.code = "INVALID_CREDENTIALS";
  error.status = 401;
  return error;
}

export async function registerUser({ name, email, password }: Registration) {
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET is required to issue authentication tokens");
  }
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

    const token = issueToken(user);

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

export async function loginUser(email: string, password: string) {
  const user = await prisma.user.findUnique({
    where: { email },
    select: {
      id: true,
      name: true,
      role: true,
      passwordHash: true,
    },
  });

  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    throw invalidCredentialsError();
  }

  const publicUser = {
    id: user.id,
    name: user.name,
    role: user.role,
  };
  return {
    token: issueToken(publicUser),
    user: publicUser,
  };
}
