<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import IconeMaterial from '../componentes/IconeMaterial.vue'
import { useSessao } from '../stores/sessao'

const sessao = useSessao()
const router = useRouter()

const email = ref('')
const senha = ref('')
const mostrarSenha = ref(false)
const enviando = ref(false)
const erro = ref(sessao.erroAoVerificar)

async function enviar() {
  if (enviando.value) return
  if (!email.value.trim() || !senha.value) {
    erro.value = 'Informe e-mail e senha'
    return
  }
  enviando.value = true
  erro.value = ''
  try {
    await sessao.entrar(email.value.trim(), senha.value)
    await router.replace('/')
  } catch (falha) {
    erro.value = (falha as Error).message
  } finally {
    enviando.value = false
  }
}

const campo =
  'min-h-11 w-full rounded-xl border border-borda bg-white px-4 py-2 text-base md:text-sm focus:border-primaria focus:outline-2 focus:outline-primaria'
</script>

<template>
  <main class="flex min-h-screen flex-col items-center justify-center p-4 max-lg:min-h-dvh md:p-8">
    <div class="flex w-full max-w-[440px] flex-col gap-6">
      <div class="flex flex-col items-center gap-2 text-center">
        <div class="flex size-12 items-center justify-center rounded-2xl bg-primaria text-white">
          <IconeMaterial nome="home" class="!size-7" />
        </div>
        <h1 class="text-[26px] font-bold tracking-tight">Casa em Dia</h1>
        <p class="text-sm text-texto-suave">Controle financeiro compartilhado da casa</p>
      </div>

      <section class="flex flex-col gap-6 rounded-2xl border border-borda bg-white p-5 md:p-8">
        <div class="flex flex-col gap-1">
          <h2 class="text-xl font-semibold">Entrar na sua conta</h2>
          <p class="text-[13px] text-texto-suave">Use seu e-mail e senha individuais para acessar.</p>
        </div>

        <form class="flex flex-col gap-4" novalidate @submit.prevent="enviar">
          <div class="flex flex-col gap-1">
            <label for="email" class="text-sm font-semibold">E-mail</label>
            <input
              id="email"
              v-model="email"
              type="email"
              autocomplete="username"
              required
              :class="campo"
            />
          </div>

          <div class="flex flex-col gap-1">
            <label for="senha" class="text-sm font-semibold">Senha</label>
            <div class="relative">
              <input
                id="senha"
                v-model="senha"
                :type="mostrarSenha ? 'text' : 'password'"
                autocomplete="current-password"
                required
                :class="[campo, 'pr-12']"
              />
              <button
                type="button"
                class="absolute inset-y-0 right-0 flex w-11 cursor-pointer items-center justify-center rounded-xl text-texto-suave hover:bg-fundo-suave focus-visible:outline-2 focus-visible:outline-primaria"
                :aria-label="mostrarSenha ? 'Ocultar senha' : 'Mostrar senha'"
                :title="mostrarSenha ? 'Ocultar senha' : 'Mostrar senha'"
                :aria-pressed="mostrarSenha"
                aria-controls="senha"
                @click="mostrarSenha = !mostrarSenha"
              >
                <IconeMaterial :nome="mostrarSenha ? 'visibility_off' : 'visibility'" class="!size-5" />
              </button>
            </div>
          </div>

          <p v-if="erro" class="rounded-xl bg-erro-suave px-4 py-2 text-sm text-erro" role="alert">
            {{ erro }}
          </p>

          <button
            type="submit"
            class="mt-1 flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-primaria px-6 text-sm font-semibold text-white hover:bg-primaria-forte focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primaria disabled:cursor-wait disabled:opacity-70"
            :disabled="enviando"
          >
            {{ enviando ? 'Entrando...' : 'Entrar' }}
            <IconeMaterial v-if="!enviando" nome="arrow_forward" class="!size-5" />
          </button>
        </form>
      </section>

      <p
        class="flex items-center gap-2 rounded-xl border border-borda bg-fundo-suave px-4 py-2 text-[13px] text-texto-suave"
      >
        <IconeMaterial nome="lock" class="!size-5 text-primaria" />
        Seu salário, sua sobra e seus gastos pessoais são privados e só aparecem no seu login.
      </p>
    </div>
  </main>
</template>
