import '@configs/env'
import { fileURLToPath } from 'node:url'
import { criarApp } from './app'
import { criarPrisma } from '@infra/database/banco'
import { lerConfig } from '@configs/config'

const { urlBanco, porta, endereco, proxy, ...config } = lerConfig(process.env)

// O caminho vale para src/ e para dist/
const pastaWeb = config.producao
  ? fileURLToPath(new URL('../../web/dist', import.meta.url))
  : undefined

const app = criarApp({ banco: criarPrisma(urlBanco), pastaWeb, ...config })
// Define o endereço usado no limite de tentativas de login
app.set('trust proxy', proxy)

app.listen(porta, endereco, (erro) => {
  if (erro) throw erro
  console.log(`API em http://${endereco}:${porta}`)
})
