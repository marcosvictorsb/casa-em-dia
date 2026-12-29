import './env'
import { criarApp } from './app'
import { criarPrisma } from './banco'
import { lerConfig } from './config'

const { urlBanco, porta, proxy, ...config } = lerConfig(process.env)

const app = criarApp({ banco: criarPrisma(urlBanco), ...config })
// Define o endereço usado no limite de tentativas de login
app.set('trust proxy', proxy)

app.listen(porta, '127.0.0.1', (erro) => {
  if (erro) throw erro
  console.log(`API em http://localhost:${porta}`)
})
