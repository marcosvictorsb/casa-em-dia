<script setup lang="ts">
import { ref, watch } from 'vue'
import { campo, rotulo as estiloDoRotulo } from './botoes'
import IconeMaterial from './IconeMaterial.vue'

const props = defineProps<{
  id: string
  rotulo: string
  autocomplete: 'current-password' | 'new-password'
}>()
const texto = defineModel<string>({ required: true })
const visivel = ref(false)

// Campo esvaziado volta a esconder o que for digitado depois
watch(texto, (valor) => {
  if (!valor) visivel.value = false
})

const acao = () => `${visivel.value ? 'Ocultar' : 'Mostrar'} ${props.rotulo.toLowerCase()}`
</script>

<template>
  <div>
    <label :for="id" :class="estiloDoRotulo">{{ props.rotulo }}</label>
    <div class="relative mt-1">
      <input
        :id="id"
        v-model="texto"
        :name="id"
        :type="visivel ? 'text' : 'password'"
        :autocomplete="autocomplete"
        autocapitalize="off"
        spellcheck="false"
        required
        :class="[campo, 'pr-12']"
      />
      <button
        type="button"
        class="absolute inset-y-0 right-0 flex w-11 cursor-pointer items-center justify-center rounded-xl text-texto-suave hover:bg-fundo-suave focus-visible:outline-2 focus-visible:outline-primaria"
        :aria-label="acao()"
        :title="acao()"
        :aria-controls="id"
        @click="visivel = !visivel"
      >
        <IconeMaterial :nome="visivel ? 'visibility_off' : 'visibility'" class="!size-5" />
      </button>
    </div>
  </div>
</template>
