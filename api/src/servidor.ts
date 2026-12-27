import { criarApp } from './app'

const porta = Number(process.env.API_PORT ?? 3333)

criarApp().listen(porta, '127.0.0.1', (erro) => {
  if (erro) throw erro
  console.log(`API em http://localhost:${porta}`)
})
