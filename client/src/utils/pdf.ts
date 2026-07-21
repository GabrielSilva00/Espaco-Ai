/**
 * Exporta um elemento do DOM como arquivo PDF de verdade (download direto),
 * sem depender do diálogo de impressão do navegador.
 *
 * `jspdf` e `html2canvas` são importados dinamicamente para ficarem FORA do
 * bundle principal — só carregam quando o usuário clica em "Baixar PDF".
 */
export async function exportElementToPdf(el: HTMLElement, filename: string): Promise<void> {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
    import('html2canvas'),
    import('jspdf'),
  ])

  const canvas = await html2canvas(el, {
    scale: 2, // nitidez em telas de alta densidade / impressão
    backgroundColor: '#ffffff',
    useCORS: true,
  })

  const pdf = new jsPDF({ unit: 'pt', format: 'a4' })
  const pageW = pdf.internal.pageSize.getWidth()
  const pageH = pdf.internal.pageSize.getHeight()
  const imgW = pageW
  const imgH = (canvas.height * imgW) / canvas.width
  const imgData = canvas.toDataURL('image/png')

  // Fatiamento em múltiplas páginas A4 quando o documento é mais alto que 1 página.
  let heightLeft = imgH
  let position = 0
  pdf.addImage(imgData, 'PNG', 0, position, imgW, imgH)
  heightLeft -= pageH
  while (heightLeft > 0) {
    position -= pageH
    pdf.addPage()
    pdf.addImage(imgData, 'PNG', 0, position, imgW, imgH)
    heightLeft -= pageH
  }

  pdf.save(filename)
}
