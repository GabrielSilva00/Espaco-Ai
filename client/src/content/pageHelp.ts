/**
 * Ajuda contextual (botão "i") de cada página: o que a página faz e um passo a passo
 * com prints. Os prints ficam em `public/help/<id>-<n>.webp` (n = número do passo).
 * Para atualizar um print, recapture a tela no modo demonstração (mock) com o campo destacado.
 */
export interface HelpStep {
  title: string
  text: string
}

export interface PageHelpEntry {
  /** Identificador usado no nome dos prints. */
  id: string
  /** Padrões de rota (sintaxe do React Router), ex.: '/espaco/:id'. */
  paths: string[]
  title: string
  intro: string
  steps: HelpStep[]
}

export const PAGE_HELP: PageHelpEntry[] = [
  // ───────────── Visitante e cliente ─────────────
  {
    id: 'buscar',
    paths: ['/buscar'],
    title: 'Buscar espaços',
    intro: 'Encontre o espaço certo para o seu evento filtrando por local, data, convidados e estrutura.',
    steps: [
      { title: 'Diga onde, quando e quantos', text: 'Preencha a cidade, a data do evento e o número de convidados. A lista atualiza sozinha enquanto você digita.' },
      { title: 'Refine com os filtros', text: 'Escolha o tipo de evento, a faixa de preço, a avaliação mínima e a infraestrutura que você precisa (no celular, toque em "Filtros").' },
      { title: 'Ordene e confira os resultados', text: 'Mude a ordem (preço, avaliação) e veja quantos espaços atendem à sua busca. Toque no coração para salvar nos favoritos.' },
      { title: 'Abra um espaço', text: 'Clique no card para ver fotos, regras, disponibilidade e o preço total da sua data.' },
    ],
  },
  {
    id: 'espaco',
    paths: ['/espaco/:id'],
    title: 'Página do espaço',
    intro: 'Veja tudo sobre o espaço e monte sua reserva com o preço total calculado na hora.',
    steps: [
      { title: 'Conheça o espaço', text: 'Veja as fotos (clique para ampliar), a localização, a capacidade e quem é o anfitrião. Use "Enviar mensagem" para tirar dúvidas.' },
      { title: 'Escolha a data no calendário', text: 'Dias ocupados aparecem marcados. Em espaços que permitem vários dias, clique no primeiro e depois no último dia.' },
      { title: 'Defina período, convidados e adicionais', text: 'No card de reserva escolha o período de cada dia, informe quantos convidados e marque os serviços extras que quiser.' },
      { title: 'Confira o total e reserve', text: 'O card mostra a entrada, a saída e o valor total com tudo incluído. Clique em "Reservar agora" para seguir ao checkout.' },
    ],
  },
  {
    id: 'checkout',
    paths: ['/checkout'],
    title: 'Revisar e confirmar a reserva',
    intro: 'Última conferência antes do pagamento: regras, contrato e valores.',
    steps: [
      { title: 'Acompanhe as etapas', text: 'O indicador no topo mostra onde você está: Revisão, Pagamento e Confirmação.' },
      { title: 'Aceite as regras da casa', text: 'Leia o que é permitido e o que não é no espaço e marque a caixa de aceite.' },
      { title: 'Leia e aceite o contrato', text: 'Abra o contrato completo; o aceite fica liberado depois que você o abre. Ele é enviado para o seu e-mail.' },
      { title: 'Confira o resumo e continue', text: 'Veja data, horários e o valor total. A lista "Para continuar" mostra o que falta; depois clique em "Continuar para o pagamento".' },
    ],
  },
  {
    id: 'confirmacao',
    paths: ['/confirmacao/:bookingId'],
    title: 'Confirmação da reserva',
    intro: 'Mostra a situação da sua reserva logo depois do pagamento.',
    steps: [
      { title: 'Veja a situação', text: '"Aguardando pagamento" muda sozinho para "Reserva confirmada" assim que o pagamento é aprovado.' },
      { title: 'Confira os dados', text: 'Espaço, data, período, número do contrato e valor total ficam resumidos aqui.' },
      { title: 'Próximos passos', text: 'Abra o contrato, fale com o anfitrião ou vá para "Minhas reservas".' },
    ],
  },
  {
    id: 'contrato',
    paths: ['/contrato/:id'],
    title: 'Contrato de locação',
    intro: 'O contrato digital da reserva, gerado automaticamente com os dados de cliente, anfitrião e evento.',
    steps: [
      { title: 'Leia as cláusulas', text: 'Partes, objeto, valores, política de cancelamento e regras de uso estão no documento.' },
      { title: 'Imprima ou baixe', text: 'Use "Imprimir" ou "Baixar PDF" para guardar uma cópia.' },
    ],
  },
  {
    id: 'reservas',
    paths: ['/minhas-reservas'],
    title: 'Minhas reservas',
    intro: 'Todas as suas reservas em um só lugar, separadas por situação.',
    steps: [
      { title: 'Escolha a situação', text: 'Use as abas para ver reservas aguardando pagamento, confirmadas, concluídas ou canceladas.' },
      { title: 'Gerencie cada reserva', text: 'Em cada card você vê data e valor, e pode pagar, ver detalhes, abrir o contrato ou cancelar.' },
    ],
  },
  {
    id: 'pagar-reserva',
    paths: ['/minhas-reservas/:bookingId/pagar'],
    title: 'Pagar reserva',
    intro: 'Conclua o pagamento de uma reserva que ficou pendente.',
    steps: [
      { title: 'Escolha a forma de pagamento', text: 'Pague com cartão ou Pix pelo Mercado Pago. No Pix, copie o código ou leia o QR Code.' },
      { title: 'Confira o resumo', text: 'Ao lado estão a data, o período e o detalhamento do valor.' },
    ],
  },
  {
    id: 'mensagens',
    paths: ['/mensagens'],
    title: 'Mensagens',
    intro: 'Converse com anfitriões e clientes sem sair da plataforma.',
    steps: [
      { title: 'Escolha a conversa', text: 'As conversas mais recentes aparecem primeiro; o número indica mensagens não lidas.' },
      { title: 'Envie sua mensagem', text: 'Escreva no campo de baixo e toque no botão de enviar. As respostas chegam em tempo real.' },
    ],
  },
  {
    id: 'perfil',
    paths: ['/perfil'],
    title: 'Meu perfil',
    intro: 'Seus dados, favoritos e segurança da conta.',
    steps: [
      { title: 'Foto e atalhos', text: 'Toque na câmera para trocar a foto. Os botões ao lado levam ao painel ou para virar anfitrião.' },
      { title: 'Navegue pelas abas', text: 'Favoritos guarda os espaços salvos; Meus dados tem nome, CPF e contato; Segurança troca a senha.' },
      { title: 'Salve as alterações', text: 'Depois de editar seus dados, clique em "Salvar alterações". Uma mensagem confirma quando der certo.' },
    ],
  },
  {
    id: 'seja-anfitriao',
    paths: ['/seja-anfitriao'],
    title: 'Seja um anfitrião',
    intro: 'Como anunciar seu espaço e começar a receber reservas.',
    steps: [
      { title: 'Entenda as vantagens', text: 'Anúncio grátis, contrato e cobrança automáticos e controle total da agenda.' },
      { title: 'Preencha seus dados', text: 'Complete o formulário de anfitrião e envie. Depois você conecta o Mercado Pago no painel.' },
    ],
  },
  {
    id: 'anfitriao-publico',
    paths: ['/anfitriao/:id'],
    title: 'Perfil do anfitrião',
    intro: 'Quem é o anfitrião e quais espaços ele anuncia.',
    steps: [
      { title: 'Conheça o anfitrião', text: 'Veja a verificação, o tempo de resposta e os números de eventos realizados.' },
      { title: 'Veja os espaços', text: 'Todos os espaços desse anfitrião ficam listados; clique para abrir.' },
    ],
  },
  {
    id: 'pagar-link',
    paths: ['/pagar/:token'],
    title: 'Pagamento por link',
    intro: 'Página enviada pelo anfitrião para você pagar um aluguel combinado.',
    steps: [
      { title: 'Confira os dados do aluguel', text: 'Espaço, data, período e valor vêm preenchidos pelo anfitrião.' },
      { title: 'Aceite e pague', text: 'Aceite as regras e o contrato e conclua o pagamento com cartão ou Pix.' },
    ],
  },
  {
    id: 'quem-somos',
    paths: ['/quem-somos'],
    title: 'Quem somos',
    intro: 'O que é a GFespaço e como ela funciona para quem aluga e para quem anuncia.',
    steps: [
      { title: 'Nossa proposta', text: 'Busca, reserva, contrato e pagamento em um só lugar.' },
      { title: 'Como funciona', text: 'Use as abas "Quero alugar" e "Tenho um espaço" para ver o passo a passo de cada perfil.' },
    ],
  },
  {
    id: 'legal',
    paths: ['/termos', '/privacidade'],
    title: 'Documentos legais',
    intro: 'Regras de uso da plataforma e como tratamos seus dados (LGPD).',
    steps: [
      { title: 'Leia por seções', text: 'O documento é dividido em seções numeradas. O contato do encarregado de dados fica ao final.' },
    ],
  },
  {
    id: 'entrar',
    paths: ['/entrar'],
    title: 'Entrar',
    intro: 'Acesse sua conta para reservar, conversar e acompanhar suas reservas.',
    steps: [
      { title: 'Entrar ou criar conta', text: 'Use o seletor no topo do cartão para alternar entre "Entrar" e "Criar conta".' },
      { title: 'Use e-mail e senha (ou Google)', text: 'Digite seu e-mail e senha e clique em "Entrar". Esqueceu a senha? Use o link logo abaixo.' },
    ],
  },
  {
    id: 'cadastrar',
    paths: ['/cadastrar'],
    title: 'Criar conta',
    intro: 'Cadastro em duas etapas rápidas.',
    steps: [
      { title: 'Seus dados', text: 'Nome, CPF (vai no contrato), telefone, e-mail e senha. A barra mostra a força da senha.' },
      { title: 'Continue para o perfil', text: 'Na próxima etapa informe cidade, estado e se quer reservar, anunciar ou ambos.' },
    ],
  },
  {
    id: 'esqueci-senha',
    paths: ['/esqueci-senha'],
    title: 'Recuperar senha',
    intro: 'Receba um link no e-mail para criar uma nova senha.',
    steps: [{ title: 'Informe seu e-mail', text: 'Digite o e-mail da conta e clique em enviar. O link vale por 30 minutos.' }],
  },
  {
    id: 'completar-cadastro',
    paths: ['/completar-cadastro'],
    title: 'Completar cadastro',
    intro: 'Depois de entrar com o Google, faltam alguns dados para usar a plataforma.',
    steps: [{ title: 'Preencha e conclua', text: 'Informe CPF, telefone, cidade e como quer usar a GFespaço, aceite os termos e conclua.' }],
  },

  // ───────────── Painel do anfitrião ─────────────
  {
    id: 'painel',
    paths: ['/anfitriao/painel'],
    title: 'Painel do anfitrião',
    intro: 'Resumo do seu negócio: receita, reservas e o que precisa da sua atenção.',
    steps: [
      { title: 'Acompanhe os números', text: 'Receita e reservas do mês, reservas ativas, aguardando pagamento, canceladas e sua nota média.' },
      { title: 'Veja a receita no gráfico', text: 'O gráfico mostra a receita dos últimos 6 meses. Passe o mouse para ver o valor de cada mês.' },
      { title: 'Abra as reservas', text: 'Clique numa reserva para ver os detalhes completos: cliente, horários e valores.' },
      { title: 'Use o menu lateral', text: 'Clique na logo para recolher ou expandir o menu. No celular, toque na logo para abri-lo.' },
    ],
  },
  {
    id: 'calendario',
    paths: ['/anfitriao/calendario'],
    title: 'Calendário',
    intro: 'Controle a agenda de cada espaço: reservas, bloqueios e aluguéis feitos por fora.',
    steps: [
      { title: 'Escolha o espaço e o mês', text: 'Selecione o espaço no topo e navegue entre os meses pelas setas.' },
      { title: 'Entenda as cores', text: 'A legenda mostra dias livres, reservados, parcialmente ocupados e bloqueados.' },
      { title: 'Bloqueie ou registre um aluguel', text: 'Clique e arraste sobre os dias para bloqueá-los. Clicando num dia livre você também pode registrar um aluguel combinado fora do site ("Reservar manualmente").' },
    ],
  },
  {
    id: 'espacos',
    paths: ['/anfitriao/espacos'],
    title: 'Meus espaços',
    intro: 'Todos os seus anúncios e o atalho para cadastrar um novo.',
    steps: [
      { title: 'Cadastre um espaço', text: 'Clique em "Cadastrar espaço" para abrir o cadastro em 5 etapas.' },
      { title: 'Edite ou veja o anúncio', text: 'Cada card mostra a situação e o preço inicial. Use "Editar" ou "Ver anúncio".' },
    ],
  },
  {
    id: 'editor',
    paths: ['/anfitriao/espacos/novo', '/anfitriao/espacos/:id/editar'],
    title: 'Cadastro do espaço',
    intro: 'Cadastre ou edite o espaço em 5 etapas. Você pode voltar a qualquer etapa antes de salvar.',
    steps: [
      { title: 'Siga as etapas', text: 'Dados básicos, Fotos, Precificação, Regras e Add-ons. O indicador mostra em qual etapa você está.' },
      { title: 'Preencha os dados básicos', text: 'Nome, descrição, endereço, capacidade, tipos de evento aceitos e infraestrutura.' },
      { title: 'Defina períodos e preços', text: 'Na etapa de precificação, escolha o modo de aluguel e informe valor e horários de cada período. Use "Remover" para tirar um período das opções.' },
    ],
  },
  {
    id: 'financeiro',
    paths: ['/anfitriao/financeiro'],
    title: 'Financeiro',
    intro: 'Tudo o que você recebeu e tem a receber, com as taxas descontadas.',
    steps: [
      { title: 'Veja o resumo', text: 'Recebido, a receber e o total líquido do período escolhido.' },
      { title: 'Filtre e confira cada transação', text: 'Escolha o período e clique em uma transação para ver valor bruto, taxas e líquido.' },
    ],
  },
  {
    id: 'contratos',
    paths: ['/anfitriao/contratos'],
    title: 'Contratos',
    intro: 'Todos os contratos gerados pelas suas reservas.',
    steps: [
      { title: 'Busque um contrato', text: 'Pesquise por cliente ou número e filtre pela situação.' },
      { title: 'Abra o documento', text: 'Clique em "Abrir" para ver, imprimir ou baixar o PDF.' },
    ],
  },
  {
    id: 'link-pagamento',
    paths: ['/anfitriao/link-pagamento'],
    title: 'Link de pagamento',
    intro: 'Cobre online um aluguel que você combinou fora do site.',
    steps: [
      { title: 'Gere o link', text: 'Escolha o aluguel manual e gere o link: o contrato digital é criado junto.' },
      { title: 'Envie e acompanhe', text: 'Copie o link e envie ao cliente. O aluguel é marcado como pago quando o pagamento for aprovado.' },
    ],
  },
  {
    id: 'contrato-modelo',
    paths: ['/anfitriao/contrato-modelo'],
    title: 'Modelos de contrato',
    intro: 'Personalize as cláusulas usadas nos contratos dos seus espaços.',
    steps: [
      { title: 'Escolha o modelo', text: 'Veja os modelos e a política de cancelamento de cada um.' },
      { title: 'Edite as cláusulas', text: 'Ajuste política de cancelamento, danos e regras e salve. A prévia mostra como fica o contrato.' },
    ],
  },
  {
    id: 'configuracoes',
    paths: ['/anfitriao/configuracoes'],
    title: 'Configurações',
    intro: 'Perfil de anfitrião, verificação, recebimentos, dados fiscais e preferências.',
    steps: [
      { title: 'Navegue pelas abas', text: 'Cada aba cuida de um assunto: perfil, verificação, recebimento (Mercado Pago), dados fiscais, notificações, reservas e segurança.' },
      { title: 'Conecte o Mercado Pago', text: 'Na aba Recebimento, conecte sua conta para receber os pagamentos das reservas.' },
    ],
  },

  // ───────────── Painel do desenvolvedor ─────────────
  {
    id: 'admin-anfitrioes',
    paths: ['/admin/anfitrioes'],
    title: 'Anfitriões',
    intro: 'Lista de anfitriões e a situação da conexão com o Mercado Pago.',
    steps: [{ title: 'Confira as conexões', text: 'Veja quem já conectou o Mercado Pago, quando e o ID de recebedor.' }],
  },
  {
    id: 'admin-contato',
    paths: ['/admin/contato'],
    title: 'Contato do site',
    intro: 'E-mail, telefone e WhatsApp exibidos no rodapé e nas páginas legais.',
    steps: [{ title: 'Edite e salve', text: 'Atualize os campos e clique em "Salvar contato".' }],
  },
  {
    id: 'admin-redes',
    paths: ['/admin/redes-sociais'],
    title: 'Redes sociais',
    intro: 'Quais redes aparecem no rodapé do site.',
    steps: [{ title: 'Ative e informe o link', text: 'Ligue cada rede, cole o endereço e salve.' }],
  },
  {
    id: 'admin-taxa',
    paths: ['/admin/taxa'],
    title: 'Taxa de serviço',
    intro: 'Comissão da plataforma descontada do repasse ao anfitrião.',
    steps: [{ title: 'Defina a porcentagem', text: 'Informe a taxa em % e salve. Ela vale imediatamente para novas reservas.' }],
  },
  {
    id: 'admin-email',
    paths: ['/admin/email'],
    title: 'E-mail (SMTP)',
    intro: 'Servidor usado para enviar os e-mails da plataforma.',
    steps: [{ title: 'Configure e teste', text: 'Preencha servidor, porta e credenciais, salve e use "Enviar teste" para conferir.' }],
  },
  {
    id: 'admin-dev',
    paths: ['/admin/desenvolvedor'],
    title: 'Desenvolvedor',
    intro: 'Liga e desliga recursos do site.',
    steps: [{ title: 'Ative recursos', text: 'Ative ou desative o login com Google/Apple e o crédito "Desenvolvido por".' }],
  },
]
