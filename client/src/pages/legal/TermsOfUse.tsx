import { LegalDoc, LegalSection } from '@/components/shared/LegalDoc'

export default function TermsOfUse() {
  return (
    <LegalDoc title="Termos de Uso" updatedAt="28 de junho de 2026">
      <p>
        Estes Termos regem o uso da plataforma EspaçoAI. Ao criar uma conta, você concorda com
        eles. Modelo a ser revisado por assessoria jurídica antes do uso em produção.
      </p>

      <LegalSection n="1" title="Objeto">
        A EspaçoAI é um marketplace que intermedia a locação de espaços para eventos entre
        anfitriões (locadores) e clientes (locatários), gerando contrato e processando pagamento.
      </LegalSection>

      <LegalSection n="2" title="Cadastro">
        Você se compromete a fornecer informações verídicas e a manter a confidencialidade das
        credenciais. É necessário ser maior de 18 anos.
      </LegalSection>

      <LegalSection n="3" title="Papéis">
        O <strong>anfitrião</strong> publica e gerencia espaços, define preços e regras. O
        <strong> cliente</strong> busca, reserva e paga. Um mesmo usuário pode ter os dois papéis.
      </LegalSection>

      <LegalSection n="4" title="Reservas e pagamentos">
        A reserva é confirmada após a aprovação do pagamento. A EspaçoAI cobra uma taxa de serviço
        sobre o valor da locação, retida automaticamente no split do pagamento; o restante é
        repassado ao anfitrião.
      </LegalSection>

      <LegalSection n="5" title="Contrato e cancelamento">
        A cada reserva é gerado um contrato de locação com as condições do anfitrião, incluindo a
        política de cancelamento e a caução. O cancelamento segue a política informada no anúncio.
      </LegalSection>

      <LegalSection n="6" title="Responsabilidades">
        A EspaçoAI não é proprietária dos espaços e atua como intermediária. Anfitriões respondem
        pela veracidade dos anúncios e pelo espaço; clientes respondem pelo uso adequado e por
        eventuais danos, conforme o contrato.
      </LegalSection>

      <LegalSection n="7" title="Conduta">
        É proibido publicar conteúdo ilícito, fraudar pagamentos, burlar a plataforma ou violar
        direitos de terceiros. Contas que descumprirem podem ser suspensas.
      </LegalSection>

      <LegalSection n="8" title="Privacidade">
        O tratamento de dados pessoais segue a nossa Política de Privacidade.
      </LegalSection>

      <LegalSection n="9" title="Foro">
        Estes Termos são regidos pelas leis brasileiras, eleito o foro do domicílio do consumidor
        para dirimir controvérsias.
      </LegalSection>
    </LegalDoc>
  )
}
