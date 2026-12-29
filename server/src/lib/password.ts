import { hash, verify } from '@node-rs/argon2';

// @node-rs/argon2 Algorithm.Argon2id === 2 (literal used because Algorithm is a const enum)
// OWASP-recommended baseline parameters for Argon2id
const ARGON2ID_OPTIONS = {
  algorithm: 2,
  memoryCost: 19_456, // 19 MiB
  timeCost: 2,
  parallelism: 1,
} as const;

export async function hashPasswordArgon2id(password: string): Promise<string> {
  return hash(password, ARGON2ID_OPTIONS);
}

export async function verifyPasswordArgon2id(input: {
  hash: string;
  password: string;
}): Promise<boolean> {
  try {
    return await verify(input.hash, input.password, ARGON2ID_OPTIONS);
  } catch {
    return false;
  }
}
