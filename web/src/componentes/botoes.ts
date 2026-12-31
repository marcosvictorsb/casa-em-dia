const base =
  'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primaria disabled:cursor-wait disabled:opacity-70'

export const botaoPrincipal = `${base} bg-primaria text-white hover:bg-primaria-forte`
export const botaoSecundario = `${base} border border-borda bg-white hover:bg-fundo-suave`
export const botaoPerigo = `${base} bg-erro text-white hover:opacity-90`
export const rotulo = 'flex flex-col gap-1 text-xs font-semibold text-texto-suave'
/** Escolha de um rádio. O rádio fica oculto na tela, mas continua no teclado. */
export const pilula =
  'flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-borda bg-fundo-suave px-3 text-[13px] font-semibold has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primaria forced-colors:has-checked:border-2 forced-colors:has-checked:border-[Highlight]'
export const pilulaMarcada =
  'has-checked:border-primaria has-checked:bg-primaria has-checked:text-white'
export const campo =
  'min-h-11 w-full rounded-xl border border-borda bg-white px-3 py-2 text-base md:text-sm font-normal text-texto focus:border-primaria focus:outline-2 focus:outline-primaria'

/** No telefone, o botão principal fica flutuando acima do menu. */
export const botaoFlutuante =
  'max-md:fixed max-md:right-4 max-md:bottom-[calc(var(--altura-menu)+0.75rem)] max-md:z-20 max-md:min-h-14 max-md:rounded-full max-md:shadow-lg'
/** Ações de uma janela: no telefone, ficam presas ao pé da tela. */
export const rodapeDaJanela =
  'max-md:sticky max-md:bottom-0 max-md:-mx-4 max-md:mt-auto max-md:bg-white max-md:px-4 max-md:pb-[max(1rem,env(safe-area-inset-bottom))]'
export const botoesDaJanela = 'flex justify-end gap-3 max-md:[&>button]:flex-1'
