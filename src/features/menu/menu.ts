import type { IconName } from '@/components/icon';

export type MenuItem = {
  label: string;
  icon: IconName;
  /** Opens the home screen of the current drawer variant. */
  home?: true;
  /** Screen opened by this item. */
  href?: '/lojas' | '/contato' | '/conta' | '/duvidas' | '/carne' | '/crediario' | '/cashback' | '/pedidos' | '/pedidos?aba=assistencia' | '/privacidade' | '/assinar-documentos';
  /** Needs a signed-in client; visitors are sent to the login screen. */
  requiresLogin?: true;
  badge?: { text: string; tone: 'amber' | 'green' };
  dot?: 'red' | 'green';
  trailing?: string;
  chevron?: boolean;
};

export const MENU_SECTIONS: { title: string; items: MenuItem[] }[] = [
  {
    title: 'Principal',
    items: [
      { label: 'Início & Ofertas', icon: 'home', home: true },
      { label: 'Minha Conta & Dados', icon: 'person', href: '/conta', requiresLogin: true, chevron: true },
      // Uma entrada só para o carnê: é nele que o cliente vê as parcelas e paga (cartão ou PIX).
      { label: 'Carnê Digital', icon: 'wallet', href: '/carne', requiresLogin: true, badge: { text: 'Cartão ou PIX', tone: 'green' } },
      { label: 'Cadastro do Crediário', icon: 'pencil', href: '/crediario', requiresLogin: true, chevron: true },
      { label: 'Histórico de Pedidos', icon: 'receipt', href: '/pedidos', requiresLogin: true, chevron: true },
    ],
  },
  {
    title: 'Serviços & Benefícios',
    items: [
      { label: 'Clube Solar Cashback', icon: 'star', href: '/cashback', requiresLogin: true, chevron: true },
      { label: 'Garantia & Assistência', icon: 'wrench', href: '/pedidos?aba=assistencia', requiresLogin: true, chevron: true },
      { label: 'Assinar Documentos', icon: 'pencil', href: '/assinar-documentos', requiresLogin: true, chevron: true },
      { label: 'Nossas Lojas', icon: 'store', href: '/lojas', chevron: true },
    ],
  },
  {
    title: 'Atendimento & Suporte',
    items: [
      { label: 'Fale Conosco', icon: 'support', href: '/contato', chevron: true },
      { label: 'Dúvidas Frequentes (FAQ)', icon: 'help', href: '/duvidas', chevron: true },
      { label: 'Privacidade & LGPD', icon: 'shield', href: '/privacidade', requiresLogin: true, chevron: true },
    ],
  },
];
