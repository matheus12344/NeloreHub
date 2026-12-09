export const CATEGORIES = [
  'Para você',
  'Touros',
  'Matrizes',
];

export const LINEAGES = [
  'Todas',
  'Karvadi',
  'Golias',
  'Taj Mahal',
  'Lemgruber',
  'Akasamu',
  'Nagpur',
  'Rastã',
  'Everest',
  'Gonthur',
  'Godhavari'
];

export const TRENDING_TAGS = [
  'Todos',
  'Genearcas',
  'Touros',
  'Matrizes',
  'Doadoras',
  'Sêmen Disponível',
  'Karvadi',
  'Golias',
  'Taj Mahal',
  'Lemgruber',
  'Akasamu',
  'Nagpur',
  'Rastã'
];

export const SUBSCRIPTION_PLANS = [
  {
    id: 'founder',
    name: 'Sócio-Fundador',
    tagline: 'Acesso VIP irrestrito + voz ativa no desenvolvimento da plataforma',
    price: 'R$ 29,90',
    period: '/mês com renovação automática',
    badge: 'PRÉ-LANÇAMENTO • 50 VAGAS EXCLUSIVAS 🏅',
    isFounder: true,
    checkoutUrl: 'https://chk.eduzz.com/E05NYXRG9X',
    features: [
      'Acesso completo a todas as funções da Cabanha VIP',
      'Acesso antecipado a todos os novos recursos e atualizações',
      'Canal exclusivo e direto para feedbacks e sugestões com os desenvolvedores',
      'Botão flutuante exclusivo no app para reportar bugs e melhorias em tempo real',
      'Selo dourado de Sócio-Fundador em seu perfil',
      'Vagas estritamente limitadas aos 50 primeiros apoiadores'
    ]
  },
  {
    id: 'starter',
    name: 'Produtor Nelore',
    tagline: 'Para pecuaristas e criadores comerciais em expansão',
    price: 'R$ 49,90',
    period: '/mês',
    badge: 'START',
    features: [
      'Acesso ao catálogo oficial de animais e genearcas',
      'Genealogia oficial em 4 gerações com tela cheia',
      'Comparador de DEPs e índices zootécnicos',
      'Pastas de animais favoritos ilimitadas',
      'Alertas de leilões e transmissões ao vivo'
    ]
  },
  {
    id: 'pro',
    name: 'Criador PRO',
    tagline: 'O plano ideal para selecionadores e cabanhas ativas',
    price: 'R$ 89,90',
    period: '/mês',
    isPopular: true,
    badge: 'MAIS ESCOLHIDO ⭐',
    features: [
      'Tudo do plano Produtor Nelore',
      'Todas as DEPs e percentis oficiais liberados',
      'Contato direto no WhatsApp com os criatórios',
      'Download oficial de laudos e fichas em PDF',
      'Filtros avançados por índices ABCZ e ANCP'
    ]
  },
  {
    id: 'vip',
    name: 'Cabanha VIP',
    tagline: 'Para cabanhas, centrais e criadores de elite',
    price: 'R$ 249,90',
    period: '/mês',
    badge: 'EXCLUSIVO 👑',
    features: [
      'Tudo do plano Criador PRO',
      'Selo oficial de Cabanha VIP Verificada',
      'Destaque no topo das buscas do app e catálogo',
      'Divulgação prioritária de lotes e leilões ao vivo',
      'Consultoria Zootécnica VIP 24h e suporte prioritário'
    ]
  }
];
