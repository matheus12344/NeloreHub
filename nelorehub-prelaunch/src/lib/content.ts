export const launch = {
  name: "NeloreHub",
  date: "2026-11-20T00:00:00-03:00",
  dateLabel: "20 de novembro de 2026",
  spots: 40,
  price: "29,90",
  checkout: "https://nelorehubapp.vercel.app",
  annual: {
    price: "299,00",
    monthlyEquivalent: (299 / 12).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    checkout: "https://nelorehubapp.vercel.app",
    savings: (29.9 * 12 - 299).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
  },
  app: "https://nelorehubapp.vercel.app",
  site: "https://www.nelorehub.com.br",
  vercelSite: "https://nelorehub-prelaunch.vercel.app",
} as const;

export const faqs = [
  { question: "Quando acontece o pré-lançamento?", answer: "O pré-lançamento acontece em 20 de novembro de 2026. Os sócios-fundadores terão acesso antecipado ao NeloreHub, antes da abertura ao público." },
  { question: "O que está incluído no plano de sócio-fundador?", answer: `Você pode assinar por R$ ${launch.price}/mês ou R$ ${launch.annual.price}/ano, com renovação automática pela Eduzz na periodicidade escolhida. As duas opções incluem acesso VIP, acesso antecipado, selo de fundador, atualizações e um canal no aplicativo para relatar bugs, enviar sugestões e dar feedbacks. Os benefícios de acesso valem enquanto a assinatura estiver ativa.` },
  { question: "Como meu acesso será identificado?", answer: "Use o mesmo e-mail no checkout Eduzz e no cadastro do NeloreHub. Esse e-mail é utilizado para identificar seu plano de sócio-fundador após a confirmação do pagamento." },
  { question: `Por que são ${launch.spots} vagas neste lote?`, answer: `O primeiro lote abre ${launch.spots} vagas para acompanhar de perto a experiência dos sócios-fundadores. Esse grupo vai usar o produto, identificar problemas e contribuir com sugestões durante o acesso antecipado. A disponibilidade deste lote é confirmada no checkout.` },
  { question: "Preciso gravar um depoimento?", answer: "Sim. Ao completar duas semanas de acesso, cada sócio-fundador deverá gravar um depoimento em vídeo com suas primeiras impressões e um feedback sobre o NeloreHub. Esse é um compromisso de participação no grupo fundador, junto do uso do aplicativo e do envio de sugestões e relatos de bugs." },
  { question: "O aplicativo vai receber atualizações?", answer: "Sim. O NeloreHub será atualizado continuamente, com melhorias, novas funcionalidades e novos animais cadastrados no acervo. O feedback dos fundadores ajudará a orientar essa evolução. As novidades serão disponibilizadas ao longo do desenvolvimento, sem um calendário fechado de funcionalidades." },
  { question: "Como funciona o pagamento anual?", answer: `O plano anual custa R$ ${launch.annual.price}, cobrados uma vez por ano. Isso equivale a R$ ${launch.annual.monthlyEquivalent}/mês e representa R$ ${launch.annual.savings} a menos por ano em comparação a 12 mensalidades de R$ ${launch.price}. O equivalente mensal é uma referência de comparação: a cobrança é anual. Os benefícios do plano fundador são os mesmos nas duas opções.` },
  { question: "Como envio bugs e sugestões?", answer: "No aplicativo, sócios-fundadores têm um botão exclusivo de feedback. Nele é possível escolher entre bug, sugestão ou feedback geral e enviar o relato diretamente à equipe. Os relatos são acompanhados na central administrativa." },
  { question: "Preciso instalar um aplicativo para usar?", answer: "O NeloreHub tem acesso pela web, em celulares e computadores. Você poderá consultar o acervo genético, explorar genealogias e organizar favoritos em uma experiência adaptada ao seu dispositivo." },
  { question: "Posso incluir animais do meu criatório?", answer: "O acervo é gerenciado pela equipe do NeloreHub. Como fundador, você pode usar o canal de sugestões para indicar animais e criatórios e colaborar com a evolução do catálogo." },
  { question: "O pagamento é seguro? E se eu desistir?", answer: "O pagamento é processado no checkout oficial da Eduzz, fora desta página. A oferta prevê garantia de satisfação de 7 dias. As formas de pagamento e as condições disponíveis são exibidas no checkout antes da compra." },
  { question: "A assinatura renova automaticamente?", answer: `Sim. No mensal, a cobrança é de R$ ${launch.price} a cada mês. No anual, é de R$ ${launch.annual.price} a cada ano. A próxima cobrança e os termos de assinatura e cancelamento são apresentados no checkout da Eduzz antes da confirmação. Você pode consultar as orientações de cancelamento na sua conta Eduzz.` },
  { question: "Sócio-fundador significa participação na empresa?", answer: "Sócio-fundador é o nome do plano de acesso ao NeloreHub. A compra dá os benefícios de uso descritos nesta página e não representa aquisição de quotas, ações ou participação societária." },
] as const;
