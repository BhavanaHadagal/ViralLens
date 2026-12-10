import bcrypt from 'bcryptjs';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { env } from '../config/env.js';
import { UserModel, type IUser } from '../models/User.js';
import { AppError, isMongoDuplicateKeyError } from '../utils/appError.js';
import type { LoginInput, RegisterInput } from '../validators/authValidator.js';

export interface AuthTokenPayload {
  sub: string;
  email: string;
}

export interface SafeUserDTO {
  id: string;
  name: string;
  email: string;
  createdAt: Date;
  updatedAt: Date;
}

export function toSafeUser(user: IUser): SafeUserDTO {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export function signJwtToken(user: IUser): string {
  const payload: AuthTokenPayload = {
    sub: user._id.toString(),
    email: user.email,
  };

  const options: SignOptions = {
    expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn'],
  };

  return jwt.sign(payload, env.JWT_SECRET, options);
}

export async function registerUser(input: RegisterInput) {
  const existing = await UserModel.findOne({ email: input.email }).lean();
  if (existing) {
    throw new AppError(409, 'An account with this email already exists.', 'EMAIL_ALREADY_EXISTS');
  }

  const saltRounds = env.NODE_ENV === 'test' ? 6 : 10;
  const hashedPassword = await bcrypt.hash(input.password, saltRounds);

  try {
    const user = await UserModel.create({
      name: input.name,
      email: input.email,
      password: hashedPassword,
    });

    const token = signJwtToken(user);
    return { user: toSafeUser(user), token };
  } catch (error) {
    if (isMongoDuplicateKeyError(error)) {
      throw new AppError(409, 'An account with this email already exists.', 'EMAIL_ALREADY_EXISTS');
    }
    throw error;
  }
}

export async function loginUser(input: LoginInput) {
  const user = await UserModel.findOne({ email: input.email }).select('+password');
  if (!user) {
    throw new AppError(401, 'Invalid email or password.', 'INVALID_CREDENTIALS');
  }

  const isMatch = await bcrypt.compare(input.password, user.password);
  if (!isMatch) {
    throw new AppError(401, 'Invalid email or password.', 'INVALID_CREDENTIALS');
  }

  const token = signJwtToken(user);
  return { user: toSafeUser(user), token };
}

export async function getCurrentUser(userId: string): Promise<SafeUserDTO> {
  const user = await UserModel.findById(userId);
  if (!user) {
    throw new AppError(401, 'Authentication required.', 'UNAUTHORIZED');
  }
  return toSafeUser(user);
}

