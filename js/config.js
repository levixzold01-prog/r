/*
 * ==========================================================
 *  CONFIGURAÇÃO DO SITE — BARBEARIA DAMATA
 *  Preencha os campos abaixo. Tudo o que ficar vazio ("")
 *  é tratado pelo site automaticamente (oculto ou "a confirmar").
 * ==========================================================
 */
window.DAMATA_CONFIG = {
  // WhatsApp com DDI (55) + DDD + número, só dígitos. Pode ter um ou mais.
  // Com mais de um, o botão "Agendar" deixa o cliente escolher o número.
  // Lista vazia: os botões de agendamento levam ao Instagram.
  whatsapp: ["5599981847850", "5599991925030"],

  // Telefone como deve aparecer no site. Ex.: "(99) 99123-4567"
  telefone: "",

  // Mensagem que já vem escrita ao abrir o WhatsApp
  mensagemWhatsapp: "Olá! Vim pelo site e gostaria de agendar um horário na Barbearia Damata.",

  instagram: "https://www.instagram.com/barbeariadamata/",

  /*
   * HORÁRIOS DE FUNCIONAMENTO
   * periodos: lista de intervalos ["abre", "fecha"] no formato 24h.
   *   Ex. com pausa para almoço: [["08:00", "12:00"], ["14:00", "19:00"]]
   * fechado: true  → o dia aparece como "Fechado".
   * Deixe periodos: [] para mostrar "A confirmar".
   */
  horarios: [
    { dia: "Segunda-feira", periodos: [["08:30", "12:00"], ["14:30", "19:00"]], fechado: false },
    { dia: "Terça-feira",   periodos: [["08:30", "12:00"], ["14:30", "19:00"]], fechado: false },
    { dia: "Quarta-feira",  periodos: [["08:30", "12:00"], ["14:30", "19:00"]], fechado: false },
    { dia: "Quinta-feira",  periodos: [["08:30", "12:00"], ["14:00", "19:00"]], fechado: false },
    { dia: "Sexta-feira",   periodos: [["08:30", "12:00"], ["14:00", "19:00"]], fechado: false },
    { dia: "Sábado",        periodos: [["08:30", "12:00"], ["14:00", "19:00"]], fechado: false },
    { dia: "Domingo",       periodos: [["08:30", "12:30"]], fechado: false }
  ],

  /*
   * PREÇOS — Ex.: "R$ 30" ou "a partir de R$ 25".
   * Vazio = o preço não aparece no cartão do serviço.
   */
  precos: {
    degrade: "R$ 25",
    infantil: "",
    personalizado: "R$ 25",
    militar: "R$ 25",
    barba: "",
    coloracao: "",
    tratamento: ""
  },

  /*
   * DEPOIMENTOS REAIS DE CLIENTES
   * Ex.: { nome: "Nome do cliente", texto: "O que ele disse", estrelas: 5 }
   * Enquanto a lista estiver vazia, a seção mostra só a nota do Google.
   */
  depoimentos: []
};
