import { LegalDoc, LegalSection } from '@/components/shared/LegalDoc'

export default function PrivacyPolicy() {
  return (
    <LegalDoc title="Política de Privacidade" updatedAt="28 de junho de 2026">
      <p>
        Esta Política descreve como a EspaçoAI trata dados pessoais, em conformidade com a Lei
        Geral de Proteção de Dados (Lei nº 13.709/2018 — LGPD). Modelo a ser revisado por
        assessoria jurídica antes do uso em produção.
      </p>

      <LegalSection n="1" title="Controlador dos dados">
        A EspaçoAI atua como controladora dos dados coletados na plataforma. Contato do
        encarregado (DPO): <strong>privacidade@espacoai.com.br</strong>.
      </LegalSection>

      <LegalSection n="2" title="Dados que coletamos">
        <ul>
          <li>Cadastro: nome, e-mail, CPF, telefone, cidade/estado e foto (opcional).</li>
          <li>Anfitriões: CPF/CNPJ e dados de recebimento (via Mercado Pago).</li>
          <li>Uso: reservas, mensagens, avaliações e dados de navegação essenciais.</li>
        </ul>
      </LegalSection>

      <LegalSection n="3" title="Finalidades e bases legais">
        <ul>
          <li>Executar a intermediação de locação (execução de contrato).</li>
          <li>Processar pagamentos e repasses (execução de contrato e obrigação legal).</li>
          <li>Segurança, prevenção a fraude e cumprimento legal (legítimo interesse/obrigação legal).</li>
          <li>Comunicações transacionais (execução de contrato).</li>
        </ul>
      </LegalSection>

      <LegalSection n="4" title="Compartilhamento">
        Compartilhamos dados apenas com operadores necessários ao serviço: Supabase
        (infraestrutura/banco), Mercado Pago (pagamentos com split) e Resend (e-mails
        transacionais). Não vendemos dados pessoais.
      </LegalSection>

      <LegalSection n="5" title="Retenção">
        Dados de cadastro são mantidos enquanto a conta existir. Dados de reservas, contratos e
        transações são retidos pelo prazo exigido por obrigações legais/contábeis, mesmo após a
        exclusão da conta — neste caso, de forma anonimizada quando possível.
      </LegalSection>

      <LegalSection n="6" title="Direitos do titular">
        Você pode confirmar o tratamento, acessar, corrigir, portar e solicitar a exclusão dos
        seus dados. A exclusão pode ser feita em <strong>Perfil → Segurança → Excluir minha
        conta</strong>, que anonimiza seus dados pessoais e bloqueia o acesso, preservando apenas
        os registros exigidos por lei.
      </LegalSection>

      <LegalSection n="7" title="Segurança">
        Adotamos controle de acesso por papel (RLS), segregação de segredos no servidor,
        criptografia em trânsito e minimização de dados expostos. Detalhes técnicos em SECURITY.md.
      </LegalSection>

      <LegalSection n="8" title="Cookies">
        Utilizamos apenas cookies essenciais à autenticação e ao funcionamento da plataforma.
      </LegalSection>

      <LegalSection n="9" title="Contato">
        Dúvidas ou solicitações: <strong>privacidade@espacoai.com.br</strong>.
      </LegalSection>
    </LegalDoc>
  )
}
