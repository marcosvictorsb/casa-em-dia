import './env'
import { criarApp } from './app'
import { criarPrisma } from './banco'
import { lerConfig } from './config'

const { urlBanco, porta, ...config } = lerConfig(process.env)

criarApp({ banco: criarPrisma(urlBanco), ...config }).listen(porta, '127.0.0.1', (erro) => {
  if (erro) throw erro
  console.log(`API em http://localhost:${porta}`)
})
