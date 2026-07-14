import { LegalDoc, LegalSection } from '@/components/shared/LegalDoc'
import { useAsync } from '@/hooks/useAsync'
import { api } from '@/services'

// E-mail de contato/DPO configurável pelo desenvolvedor em Admin → Contato do site.
const FALLBACK_EMAIL = 'oficialespacoai@gmail.com'

export default function PrivacyPolicy() {
  const { data: contact } = useAsync(() => api.settings.getSiteContact(), [])
  const email = contact?.email || FALLBACK_EMAIL

  return (
    <LegalDoc title="Política de Privacidade" updatedAt="13 de julho de 2026">
      <p>
        Esta Política de Privacidade descreve como a <strong>EspaçoAI</strong> ("EspaçoAI", "nós")
        coleta, utiliza, compartilha e protege os dados pessoais de usuários da plataforma —
        anfitriões, clientes e visitantes ("você", "titular") —, em conformidade com a{' '}
        <strong>Lei nº 13.709/2018 (Lei Geral de Proteção de Dados Pessoais — LGPD)</strong>, o
        Marco Civil da Internet (Lei nº 12.965/2014) e o Código de Defesa do Consumidor.
      </p>
      <p>
        Ao criar uma conta, navegar ou utilizar nossos serviços, você declara estar ciente desta
        Política. Este é um documento modelo e deve ser revisado por assessoria jurídica antes do
        uso em produção.
      </p>

      <LegalSection n="1" title="Controlador e Encarregado (DPO)">
        <p>
          A EspaçoAI atua como <strong>controladora</strong> dos dados pessoais tratados na
          plataforma, definindo as finalidades e os meios do tratamento.
        </p>
        <p>
          Para exercer seus direitos ou esclarecer dúvidas sobre privacidade, contate o nosso
          Encarregado pelo Tratamento de Dados Pessoais (DPO): <strong>{email}</strong>.
        </p>
      </LegalSection>

      <LegalSection n="2" title="Definições">
        <ul>
          <li><strong>Dado pessoal</strong>: informação relacionada a pessoa natural identificada ou identificável.</li>
          <li><strong>Dado pessoal sensível</strong>: dado sobre origem racial, convicção religiosa, saúde, biometria, entre outros (não coletados intencionalmente por nós).</li>
          <li><strong>Titular</strong>: pessoa a quem se referem os dados tratados.</li>
          <li><strong>Tratamento</strong>: toda operação com dados pessoais (coleta, uso, armazenamento, compartilhamento, eliminação etc.).</li>
          <li><strong>Controlador</strong>: quem decide sobre o tratamento (a EspaçoAI).</li>
          <li><strong>Operador</strong>: quem trata dados em nome do controlador (nossos fornecedores).</li>
        </ul>
      </LegalSection>

      <LegalSection n="3" title="Dados que coletamos">
        <p><strong>3.1. Dados fornecidos por você</strong></p>
        <ul>
          <li>Cadastro: nome completo, e-mail, CPF, telefone, cidade e estado; foto de perfil (opcional).</li>
          <li>Anfitriões: CPF ou CNPJ, razão social/nome fantasia e dados de recebimento processados via Mercado Pago.</li>
          <li>Conteúdo gerado: anúncios de espaços, fotos, mensagens no chat, avaliações e informações de reservas.</li>
        </ul>
        <p><strong>3.2. Dados recebidos de terceiros (login social)</strong></p>
        <ul>
          <li>Ao optar por <strong>entrar com o Google</strong>, recebemos do Google seu nome, endereço de e-mail e foto de perfil, conforme as permissões concedidas na tela de consentimento. Não temos acesso à sua senha do Google.</li>
        </ul>
        <p><strong>3.3. Dados coletados automaticamente</strong></p>
        <ul>
          <li>Dados técnicos essenciais ao funcionamento: identificadores de sessão, endereço IP, tipo de dispositivo e navegador e registros de acesso (logs), mantidos nos termos do Marco Civil da Internet.</li>
        </ul>
      </LegalSection>

      <LegalSection n="4" title="Finalidades e bases legais">
        <p>Tratamos seus dados para as finalidades abaixo, com as respectivas bases legais da LGPD:</p>
        <ul>
          <li><strong>Criar e autenticar sua conta</strong> — execução de contrato (art. 7º, V).</li>
          <li><strong>Intermediar a locação de espaços</strong> (busca, reserva, geração de contrato) — execução de contrato (art. 7º, V).</li>
          <li><strong>Processar pagamentos e repasses</strong> (split entre plataforma e anfitrião) — execução de contrato e cumprimento de obrigação legal/regulatória (art. 7º, V e II).</li>
          <li><strong>Enviar comunicações transacionais</strong> (confirmações, contratos, avisos de reserva) — execução de contrato (art. 7º, V).</li>
          <li><strong>Prevenir fraudes e garantir a segurança</strong> da plataforma e dos usuários — legítimo interesse (art. 7º, IX) e cumprimento de obrigação legal (art. 7º, II).</li>
          <li><strong>Cumprir obrigações legais, contábeis e fiscais</strong> e atender autoridades — obrigação legal (art. 7º, II).</li>
          <li><strong>Exercer direitos em processos</strong> judiciais, administrativos ou arbitrais — art. 7º, VI.</li>
          <li><strong>Enviar comunicações de marketing</strong> (quando aplicável) — consentimento (art. 7º, I), revogável a qualquer momento.</li>
        </ul>
      </LegalSection>

      <LegalSection n="5" title="Compartilhamento de dados">
        <p>
          Não vendemos seus dados pessoais. Compartilhamos dados apenas na medida necessária para
          operar o serviço, com os seguintes destinatários:
        </p>
        <ul>
          <li><strong>Entre usuários da plataforma</strong>: dados necessários à reserva são compartilhados entre anfitrião e cliente (ex.: nome, contato e dados do contrato de locação).</li>
          <li><strong>Operadores (fornecedores)</strong>: Supabase (infraestrutura, autenticação e banco de dados), Mercado Pago (processamento de pagamentos com split) e Resend (envio de e-mails transacionais).</li>
          <li><strong>Provedor de login social</strong>: Google, quando você opta por autenticar com sua conta Google.</li>
          <li><strong>Autoridades públicas</strong>: mediante requisição legal, ordem judicial ou para o exercício regular de direitos.</li>
        </ul>
      </LegalSection>

      <LegalSection n="6" title="Transferência internacional de dados">
        Alguns operadores (como Supabase e Google) podem armazenar ou processar dados em servidores
        localizados fora do Brasil. Nesses casos, adotamos salvaguardas contratuais e técnicas
        adequadas e observamos as hipóteses previstas nos arts. 33 a 36 da LGPD.
      </LegalSection>

      <LegalSection n="7" title="Cookies e tecnologias semelhantes">
        Utilizamos apenas cookies e armazenamento local <strong>essenciais</strong> à autenticação e
        ao funcionamento da plataforma (por exemplo, para manter sua sessão ativa). Não utilizamos
        cookies de publicidade de terceiros. Você pode gerenciar cookies nas configurações do seu
        navegador, ciente de que bloqueá-los pode afetar o funcionamento do serviço.
      </LegalSection>

      <LegalSection n="8" title="Retenção e eliminação">
        <p>
          Mantemos seus dados de cadastro enquanto sua conta estiver ativa. Dados de reservas,
          contratos, pagamentos e registros de acesso são retidos pelos prazos exigidos por
          obrigações legais, contábeis e fiscais, ainda que após a exclusão da conta.
        </p>
        <p>
          Encerrado o tratamento, os dados são eliminados ou <strong>anonimizados</strong> quando
          possível, ressalvadas as hipóteses de guarda obrigatória previstas no art. 16 da LGPD.
        </p>
      </LegalSection>

      <LegalSection n="9" title="Seus direitos como titular">
        <p>Nos termos do art. 18 da LGPD, você pode, a qualquer momento e mediante requisição:</p>
        <ul>
          <li>Confirmar a existência de tratamento dos seus dados;</li>
          <li>Acessar os seus dados;</li>
          <li>Corrigir dados incompletos, inexatos ou desatualizados;</li>
          <li>Solicitar a anonimização, o bloqueio ou a eliminação de dados desnecessários ou tratados em desconformidade com a lei;</li>
          <li>Solicitar a portabilidade dos dados a outro fornecedor;</li>
          <li>Solicitar a eliminação dos dados tratados com base no consentimento;</li>
          <li>Obter informação sobre com quem compartilhamos seus dados;</li>
          <li>Ser informado sobre a possibilidade de não fornecer consentimento e suas consequências;</li>
          <li>Revogar o consentimento a qualquer tempo.</li>
        </ul>
      </LegalSection>

      <LegalSection n="10" title="Como exercer seus direitos">
        <p>
          Você pode exercer boa parte desses direitos diretamente na plataforma, em{' '}
          <strong>Perfil → Segurança</strong>, incluindo a opção <strong>Excluir minha conta</strong>,
          que anonimiza seus dados pessoais e bloqueia o acesso, preservando apenas os registros
          exigidos por lei.
        </p>
        <p>
          Para as demais solicitações, escreva ao nosso Encarregado em <strong>{email}</strong>.
          Poderemos solicitar informações adicionais para confirmar a sua identidade antes de
          atender ao pedido.
        </p>
      </LegalSection>

      <LegalSection n="11" title="Segurança da informação">
        Adotamos medidas técnicas e organizacionais para proteger seus dados, incluindo controle de
        acesso por papel (Row Level Security), criptografia em trânsito (HTTPS), segregação de
        segredos no servidor, cabeçalhos de segurança (CSP, HSTS) e minimização dos dados expostos
        na interface. Nenhum sistema é totalmente imune a riscos, mas trabalhamos continuamente para
        mitigá-los.
      </LegalSection>

      <LegalSection n="12" title="Incidentes de segurança">
        Na hipótese de incidente de segurança que possa acarretar risco ou dano relevante aos
        titulares, comunicaremos a Autoridade Nacional de Proteção de Dados (ANPD) e os titulares
        afetados, nos prazos e na forma da legislação aplicável.
      </LegalSection>

      <LegalSection n="13" title="Dados de crianças e adolescentes">
        A plataforma é destinada a maiores de 18 anos. Não coletamos intencionalmente dados de
        menores de idade. Caso identifiquemos tal coleta sem o devido amparo legal, os dados serão
        eliminados.
      </LegalSection>

      <LegalSection n="14" title="Alterações desta Política">
        Podemos atualizar esta Política a qualquer momento. A data da "Última atualização" no topo
        indica a versão vigente. Alterações relevantes serão comunicadas pelos canais da plataforma.
      </LegalSection>

      <LegalSection n="15" title="Legislação, foro e ANPD">
        Esta Política é regida pela legislação brasileira. Sem prejuízo do direito de reclamar
        perante a ANPD, fica eleito o foro do domicílio do titular consumidor para dirimir eventuais
        controvérsias.
      </LegalSection>

      <LegalSection n="16" title="Contato">
        Dúvidas, solicitações ou reclamações sobre privacidade e proteção de dados:{' '}
        <strong>{email}</strong>.
      </LegalSection>
    </LegalDoc>
  )
}
