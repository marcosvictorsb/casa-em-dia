export const SEM_CONEXAO = 'Não foi possível conectar ao servidor. Tente novamente.'

export class ErroDaApi extends Error {
  constructor(
    mensagem: string,
    readonly status = 0,
    readonly campos: string[] = [],
  ) {
    super(mensagem)
  }
}

export interface Pedido {
  metodo?: 'POST' | 'PUT' | 'DELETE'
  corpo?: unknown
}

/** Erros 4xx trazem uma mensagem pensada para a pessoa; os demais, não. */
export async function pedir<T = void>(url: string, { metodo, corpo }: Pedido = {}): Promise<T> {
  let resposta: Response
  try {
    resposta = await fetch(url, {
      method: metodo,
      ...(corpo !== undefined && {
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(corpo),
      }),
    })
  } catch {
    throw new ErroDaApi(SEM_CONEXAO)
  }

  if (resposta.ok) {
    if (resposta.status === 204) return undefined as T
    return resposta.json().catch(() => {
      throw new ErroDaApi(SEM_CONEXAO)
    })
  }

  if (resposta.status >= 400 && resposta.status < 500) {
    const dados = await resposta.json().catch(() => null)
    if (typeof dados?.erro === 'string') {
      throw new ErroDaApi(dados.erro, resposta.status, dados.campos)
    }
  }
  throw new ErroDaApi(SEM_CONEXAO, resposta.status)
}
