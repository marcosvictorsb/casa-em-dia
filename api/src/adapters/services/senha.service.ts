// Senhas: só o hash Argon2 é guardado.
import argon2 from 'argon2'

export interface ISenhaService {
  hash(senha: string): Promise<string>
  confere(hash: string, senha: string): Promise<boolean>
}

export class SenhaService implements ISenhaService {
  hash(senha: string) {
    return argon2.hash(senha)
  }

  confere(hash: string, senha: string) {
    return argon2.verify(hash, senha)
  }
}
