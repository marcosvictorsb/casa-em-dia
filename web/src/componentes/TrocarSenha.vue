<script setup lang="ts">
import { ref, watch } from 'vue'
import { useSessao } from '../stores/sessao'
import { botaoPrincipal } from './botoes'
import CampoDeSenha from './CampoDeSenha.vue'

const sessao = useSessao()
const atual = ref('')
const nova = ref('')
const confirmacao = ref('')
const enviando = ref(false)
const erro = ref('')
const salvo = ref(false)

// Voltar a digitar tira o aviso de sucesso da troca anterior
watch([atual, nova, confirmacao], (campos) => {
  if (campos.some(Boolean)) salvo.value = false
})

/** A mesma regra da API. Ela confere de novo. */
function problema() {
  if (!atual.value) return 'Informe a senha atual'
  if (nova.value.length < 10 || nova.value.length > 200) {
    return 'A nova senha precisa ter de 10 a 200 caracteres'
  }
  if (nova.value !== confirmacao.value) return 'A confirmação não é igual à nova senha'
  return ''
}

async function trocar() {
  if (enviando.value) return
  salvo.value = false
  erro.value = problema()
  if (erro.value) return

  enviando.value = true
  try {
    await sessao.pedirLogado('/api/senha', {
      metodo: 'POST',
      corpo: { senhaAtual: atual.value, novaSenha: nova.value },
    })
    salvo.value = true
  } catch (falha) {
    erro.value = (falha as Error).message
  } finally {
    // Depois de enviadas, as senhas não ficam na tela
    atual.value = nova.value = confirmacao.value = ''
    enviando.value = false
  }
}
</script>

<template>
  <section class="senha rounded-2xl border border-borda bg-white p-4 md:p-6">
    <h2 class="text-xl font-semibold">Senha</h2>
    <p class="mt-1 mb-4 text-[13px] text-texto-suave">
      Troque a senha do seu login. Você continua conectado aqui, e os outros acessos com a sua conta
      são encerrados.
    </p>
    <form class="flex flex-col gap-4" novalidate @submit.prevent="trocar">
      <!-- Diz ao gerenciador de senhas de qual conta é a senha nova -->
      <input
        type="text"
        name="username"
        autocomplete="username"
        :value="sessao.usuario?.email"
        readonly
        hidden
      />
      <fieldset :disabled="enviando" class="grid min-w-0 grid-cols-1 items-start gap-4 md:grid-cols-3">
        <CampoDeSenha
          id="senha-atual"
          v-model="atual"
          rotulo="Senha atual"
          autocomplete="current-password"
        />
        <CampoDeSenha
          id="nova-senha"
          v-model="nova"
          rotulo="Nova senha"
          autocomplete="new-password"
        />
        <CampoDeSenha
          id="confirmacao-da-senha"
          v-model="confirmacao"
          rotulo="Confirmação da nova senha"
          autocomplete="new-password"
        />
      </fieldset>
      <p class="text-[13px] text-texto-suave">A nova senha precisa ter de 10 a 200 caracteres.</p>
      <p v-if="erro" class="rounded-xl bg-erro-suave px-4 py-2 text-sm text-erro" role="alert">
        {{ erro }}
      </p>
      <p
        v-if="salvo"
        class="rounded-xl bg-sucesso-suave px-4 py-2 text-sm text-sucesso-texto"
        role="status"
      >
        Senha trocada.
      </p>
      <div class="flex justify-end max-md:[&>button]:w-full">
        <button type="submit" :class="botaoPrincipal" :disabled="enviando">
          {{ enviando ? 'Trocando...' : 'Trocar senha' }}
        </button>
      </div>
    </form>
  </section>
</template>
