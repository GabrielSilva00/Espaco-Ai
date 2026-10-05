import { LegalDoc, LegalSection } from '@/components/shared/LegalDoc'
import { useAsync } from '@/hooks/useAsync'
import { api } from '@/services'

// E-mail de contato configurável pelo desenvolvedor em Admin → Contato do site.
const FALLBACK_EMAIL = 'contato@gfespaco.com.br'

export default function TermsOfUse() {
  const { data: contact } = useAsync(() => api.settings.getSiteContact(), [])
  const email = contact?.email || FALLBACK_EMAIL

  return (
    <LegalDoc title="Termos de Serviço" updatedAt="13 de julho de 2026">
      <p>
        Estes Termos de Serviço ("Termos") regem o acesso e o uso da plataforma{' '}
        <strong>GFespaço</strong> ("GFespaço", "plataforma", "nós"), um marketplace que intermedia a
        locação de espaços para eventos. Ao criar uma conta ou utilizar a plataforma, você ("usuário")
        declara ter lido, compreendido e aceito estes Termos e a nossa{' '}
        <a href="/privacidade" className="font-medium text-accent underline underline-offset-4 hover:text-accent-hover">Política de Privacidade</a>.
      </p>
      <p>
        Este é um documento modelo e deve ser revisado por assessoria jurídica antes do uso em
        produção. Caso não concorde com qualquer condição, não utilize a plataforma.
      </p>

      <LegalSection n="1" title="Definições">
        <ul>
          <li><strong>Anfitrião</strong>: usuário que anuncia e disponibiliza espaços para locação.</li>
          <li><strong>Cliente</strong>: usuário que busca, reserva e paga pela locação de um espaço.</li>
          <li><strong>Espaço</strong>: imóvel ou local anunciado para realização de eventos.</li>
          <li><strong>Reserva</strong>: solicitação de locação de um espaço para data e período determinados.</li>
          <li><strong>Taxa de serviço</strong>: valor cobrado pela GFespaço pela intermediação.</li>
        </ul>
      </LegalSection>

      <LegalSection n="2" title="Objeto e natureza do serviço">
        <p>
          A GFespaço é uma plataforma de tecnologia que conecta anfitriões e clientes, oferecendo
          ferramentas de anúncio, busca, comunicação, geração de contrato e processamento de
          pagamento.
        </p>
        <p>
          A GFespaço <strong>não é proprietária, locadora ou administradora dos espaços</strong> e{' '}
          <strong>não é parte do contrato de locação</strong> celebrado entre anfitrião e cliente,
          atuando exclusivamente como intermediadora.
        </p>
      </LegalSection>

      <LegalSection n="3" title="Cadastro e conta">
        <ul>
          <li>É necessário ser maior de 18 anos e plenamente capaz.</li>
          <li>Você se compromete a fornecer informações verídicas, completas e atualizadas.</li>
          <li>Você é responsável pela confidencialidade das suas credenciais e por toda atividade em sua conta.</li>
          <li>É permitido autenticar-se por e-mail e senha ou por <strong>login social (Google)</strong>; ao usar o login social, você autoriza o recebimento dos dados descritos na Política de Privacidade.</li>
          <li>Notifique-nos imediatamente sobre qualquer uso não autorizado da sua conta.</li>
        </ul>
      </LegalSection>

      <LegalSection n="4" title="Papéis do usuário">
        O <strong>anfitrião</strong> publica e gerencia espaços, define preços, regras, disponibilidade
        e política de cancelamento. O <strong>cliente</strong> busca, reserva e paga pela locação. Um
        mesmo usuário pode atuar em ambos os papéis.
      </LegalSection>

      <LegalSection n="5" title="Obrigações do anfitrião">
        <ul>
          <li>Garantir a veracidade e a exatidão das informações, fotos, preços e regras dos anúncios.</li>
          <li>Deter os direitos e autorizações necessários para locar o espaço.</li>
          <li>Manter a disponibilidade e as condições anunciadas e honrar as reservas confirmadas.</li>
          <li>Responder pelas obrigações fiscais, tributárias e legais decorrentes da locação e da sua atividade.</li>
          <li>Cumprir a legislação aplicável, incluindo normas de segurança, acessibilidade e vizinhança.</li>
        </ul>
      </LegalSection>

      <LegalSection n="6" title="Obrigações do cliente">
        <ul>
          <li>Utilizar o espaço conforme o contrato, as regras do anúncio e a finalidade declarada.</li>
          <li>Zelar pela conservação do espaço e responder por danos causados durante o uso.</li>
          <li>Respeitar a capacidade máxima, os horários e as demais condições informadas.</li>
          <li>Efetuar os pagamentos devidos nas condições contratadas.</li>
        </ul>
      </LegalSection>

      <LegalSection n="7" title="Reservas">
        A reserva é solicitada pelo cliente para uma data e período específicos e torna-se{' '}
        <strong>confirmada após a aprovação do pagamento</strong>. A confirmação bloqueia a data na
        agenda do espaço e dá origem ao contrato de locação entre as partes.
      </LegalSection>

      <LegalSection n="8" title="Preços, taxas e pagamentos">
        <ul>
          <li>Os preços da locação são definidos pelo anfitrião e exibidos antes da confirmação, incluindo eventuais adicionais (limpeza, itens extras) e a taxa de serviço.</li>
          <li>A GFespaço cobra uma <strong>taxa de serviço</strong> pela intermediação, retida automaticamente no <strong>split</strong> do pagamento; o valor restante é repassado ao anfitrião.</li>
          <li>Os pagamentos são processados por parceiro (Mercado Pago). A GFespaço não armazena dados completos de cartão.</li>
          <li>Repasses ao anfitrião observam os prazos e as condições do parceiro de pagamento.</li>
        </ul>
      </LegalSection>

      <LegalSection n="9" title="Contrato de locação">
        A cada reserva confirmada é gerado um <strong>contrato de locação</strong> com as condições do
        anfitrião, incluindo valor, política de cancelamento, caução e regras de uso —, celebrado
        diretamente entre anfitrião e cliente. A GFespaço disponibiliza a ferramenta de geração e
        assinatura, mas não é parte do contrato.
      </LegalSection>

      <LegalSection n="10" title="Cancelamento e reembolso">
        O cancelamento segue a <strong>política informada no anúncio</strong> e no contrato (flexível,
        moderada ou rígida). Os valores reembolsáveis são calculados conforme essa política e o
        momento do cancelamento. A taxa de serviço pode não ser reembolsável, conforme indicado no
        fluxo de reserva.
      </LegalSection>

      <LegalSection n="11" title="Caução e danos">
        O anfitrião pode exigir <strong>caução</strong> (depósito) como garantia. Havendo dano ao
        espaço ou descumprimento contratual, o anfitrião poderá reter, total ou parcialmente, a
        caução, na forma do contrato. Controvérsias sobre danos são resolvidas entre as partes,
        podendo a GFespaço mediar de boa-fé, sem se responsabilizar pelo resultado.
      </LegalSection>

      <LegalSection n="12" title="Conteúdo do usuário e avaliações">
        Você é responsável pelo conteúdo que publica (anúncios, fotos, mensagens e avaliações) e
        garante deter os direitos necessários. Ao publicar, você concede à GFespaço licença não
        exclusiva, gratuita e mundial para hospedar e exibir esse conteúdo na operação do serviço. As
        avaliações devem ser verídicas e refletir experiências reais.
      </LegalSection>

      <LegalSection n="13" title="Condutas proibidas">
        <ul>
          <li>Fornecer informações falsas ou se passar por terceiros.</li>
          <li>Publicar conteúdo ilícito, ofensivo, discriminatório ou que viole direitos de terceiros.</li>
          <li>Fraudar pagamentos ou tentar burlar a taxa de serviço e o fluxo da plataforma (por exemplo, combinar pagamentos por fora).</li>
          <li>Utilizar a plataforma para fins ilegais ou não autorizados, ou comprometer sua segurança.</li>
        </ul>
      </LegalSection>

      <LegalSection n="14" title="Propriedade intelectual">
        A marca, o design, o software e os demais elementos da plataforma pertencem à GFespaço ou a
        seus licenciadores e são protegidos por lei. Estes Termos não transferem qualquer direito de
        propriedade intelectual ao usuário.
      </LegalSection>

      <LegalSection n="15" title="Limitação de responsabilidade">
        Na qualidade de intermediadora, a GFespaço não se responsabiliza pela qualidade, segurança,
        legalidade ou disponibilidade dos espaços, tampouco pelo cumprimento das obrigações entre
        anfitrião e cliente. Respondemos apenas por danos diretos a que dermos causa, nos limites da
        legislação aplicável, ressalvados os direitos do consumidor previstos em lei.
      </LegalSection>

      <LegalSection n="16" title="Suspensão e encerramento">
        Podemos suspender ou encerrar contas que violem estes Termos, a legislação ou que apresentem
        risco à plataforma e aos usuários. Você pode encerrar sua conta a qualquer momento em{' '}
        <strong>Perfil → Segurança</strong>, observadas as retenções legais descritas na Política de
        Privacidade.
      </LegalSection>

      <LegalSection n="17" title="Comunicações">
        Você concorda em receber comunicações transacionais (confirmações, contratos e avisos) por
        e-mail e pelos canais da plataforma, essenciais à prestação do serviço.
      </LegalSection>

      <LegalSection n="18" title="Alterações dos Termos">
        Podemos alterar estes Termos a qualquer momento. A data da "Última atualização" indica a
        versão vigente. O uso continuado após alterações relevantes implica concordância com a nova
        versão.
      </LegalSection>

      <LegalSection n="19" title="Legislação aplicável e foro">
        Estes Termos são regidos pelas leis brasileiras, incluindo o Código de Defesa do Consumidor.
        Fica eleito o foro do domicílio do consumidor para dirimir controvérsias, sem prejuízo de
        outros foros previstos em lei.
      </LegalSection>

      <LegalSection n="20" title="Contato">
        Dúvidas sobre estes Termos ou assuntos de privacidade: <strong>{email}</strong>.
      </LegalSection>
    </LegalDoc>
  )
}
