import { MINUS } from './netSign.ts'

/**
 * Text for the PDF's built-in Helvetica, which has no true minus sign: jsPDF printed it as a quote mark
 * and spread the rest of the line out past its column. The plain hyphen is in the font.
 */
export function pdfText(text: string): string {
  return text.replaceAll(MINUS, '-')
}
