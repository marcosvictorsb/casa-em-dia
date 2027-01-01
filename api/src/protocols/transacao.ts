/**
 * Executa o bloco em uma transação com a casa travada. O bloco recebe os
 * repositories já ligados à transação e pode rodar de novo se houver deadlock:
 * não deve ter efeito fora do banco. `casaId` vem sempre do usuário do token.
 */
export interface ITransacaoDaCasa<Repositorios> {
  executar<T>(casaId: number, bloco: (repositorios: Repositorios) => Promise<T>): Promise<T>
}
