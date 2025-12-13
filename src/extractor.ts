import * as fs from 'fs';
import * as path from 'path';
import { PDFParse, PasswordException } from 'pdf-parse';
import ExcelJS from 'exceljs';

interface Transaction {
  date: string;
  description: string;
  amount: number;
}

class CreditCardInvoiceExtractor {
  private async extractTextFromPDF(pdfPath: string, password?: string): Promise<string> {
    const dataBuffer = fs.readFileSync(pdfPath);
    const loadParams: any = {
      data: dataBuffer,
    };
    
    if (password) {
      loadParams.password = password;
      console.log(`Tentando desbloquear PDF com a senha fornecida...`);
    }

    const parser = new PDFParse(loadParams);   
    try {
      const result = await parser.getText();
      console.log(`PDF processado com sucesso!`);
      return result.text;
    } catch (error: any) {
      await parser.destroy();
    
      if (error instanceof PasswordException || error.name === 'PasswordException') {
        if (password) {
          throw new Error(
            `Senha incorreta! A senha fornecida não está correta.\n` +
            `Dicas:\n` +
            `  • Verifique os últimos 4 dígitos do CPF\n` +
            `  • Pode ser os primeiros 4 dígitos do CPF\n` +
            `  • Pode ser a data de nascimento (DDMMAAAA)\n` +
            `  • Tente abrir o PDF manualmente para confirmar a senha`
          );
        } else {
          throw new Error(
            `PDF protegido com senha. Forneça a senha para desbloquear o documento.`
          );
        }
      }

      console.error('Erro ao ler PDF:', error.message);
      throw error;
    }
  }

  protected parseTransactions(text: string): Transaction[] {
    const transactions: Transaction[] = [];
    const lines = text.split('\n');

    const datePattern = /^(\d{2}\/\d{2}(?:\/\d{2,4})?)/;
    const amountPattern = /(\d{1,3}(?:\.\d{3})*,\d{2})\s*$/;
    const stopPatterns = [
      /compras\s+parceladas\s*[-–—]\s*próximas\s+faturas/i,
      /compras\s+parceladas.*próximas\s+faturas/i,
      /resumo\s+de\s+compras\s+parceladas/i,
    ];

    const internationalSectionPattern = /lançamentos\s+internacionais/i;
    const iofPatterns = [
      /\b(iof)\b/i,
      /\b(repasse\s+de\s+iof)\b/i,
      /\b(iof\s+sobre\s+compras\s+no\s+exterior)\b/i,
      /\b(valor\s+do\s+iof)\b/i,
      /\b(repasse\s+de\s+iof\s+em\s+r\$)\b/i
    ];
    const regexIOF = /^\d+(,\d{2})?$/;

    let shouldStop = false;
    let totalFaturaValue: number | null = null;
    let lastProcessedTransaction: string | null = null;
    let foundLastValidTransaction = false;
    let inInternationalSection = false;
    let lastInternationalPurchaseDate: string | null = null;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      // console.log('line: ', line);
      const internacionalMatch = line.match(internationalSectionPattern);
      if (internacionalMatch) console.log('internacionalMatch: ', internacionalMatch);
      // const iofMatch = iofPatterns.some(pattern => line.match(pattern));
      const iofMatch = line.match(regexIOF);
      if (iofMatch) console.log('line: ', line);
      const match = line.match(regexIOF);
      console.log('match: ', match);
      console.log(`[${i}] ${JSON.stringify(line)}`);
      if (!line || line.length < 10) continue;

      const lineLower = line.toLowerCase();

      const dateMatch = line.match(datePattern);
      const amountMatch = line.match(amountPattern);

      if (!inInternationalSection && internationalSectionPattern.test(line)) {
        if (!dateMatch || !amountMatch) {
          inInternationalSection = true;
          console.log('Seção de lançamentos internacionais encontrada', {
            sectionStartLine: i + 1,
            lineContent: line.trim()
          });
        }
      }

      // Detecção de IOF total dentro da seção internacional
      if (inInternationalSection && !dateMatch && amountMatch) {
        const containsIOFDescription = iofPatterns.some(pattern => pattern.test(line));
        if (containsIOFDescription) {
          const valueStr = amountMatch[1];
          const valueStartIndex = line.lastIndexOf(valueStr);
          let description = line.substring(0, valueStartIndex).trim().replace(/\s+/g, ' ');
          description = description.replace(/\s*-\s*$/, '').trim();
          const iofAmount = parseFloat(valueStr.replace(/\./g, '').replace(',', '.'));
          if (iofAmount > 0 && !isNaN(iofAmount)) {
            const normalizedDescription = 'Repasse de IOF em R$';
            let iofDate = lastInternationalPurchaseDate;
            if (!iofDate) {
              const lastTransaction = transactions[transactions.length - 1];
              if (lastTransaction) {
                iofDate = lastTransaction.date;
                console.warn('IOF detectado mas lastInternationalPurchaseDate é null. Usando data da última transação processada.', {
                  usedDate: iofDate,
                  description: normalizedDescription,
                  amount: iofAmount
                });
              } else {
                console.warn('IOF detectado mas não há data disponível. Pulando criação de Transaction.', {
                  description: normalizedDescription,
                  amount: iofAmount
                });
                continue;
              }
            }
            const iofTransaction: Transaction = {
              date: iofDate,
              description: normalizedDescription,
              amount: iofAmount
            };
            transactions.push(iofTransaction);
            console.log('IOF total identificado e Transaction criada', {
              description: normalizedDescription,
              amount: iofAmount,
              associatedDate: iofDate
            });
          }
        }
      }

      if (dateMatch && amountMatch) {
        const dateStr = dateMatch[1];
        const valueStr = amountMatch[1];
        
        const dateEndIndex = line.indexOf(dateStr) + dateStr.length;
        const valueStartIndex = line.lastIndexOf(valueStr);
        
        let description = line
          .substring(dateEndIndex, valueStartIndex)
          .trim()
          .replace(/\s+/g, ' ');

        description = description.replace(/\s*-\s*$/, '').trim();

        let amount = parseFloat(
          valueStr.replace(/\./g, '').replace(',', '.')
        );
        
        const lineBeforeValue = line.substring(0, valueStartIndex).trim();
        if (description.toUpperCase().includes('ESTORNO') || 
            lineBeforeValue.endsWith('-') ||
            (lineBeforeValue.includes('-') && !lineBeforeValue.match(/\d{2}\/\d{2}/))) {
          amount = -Math.abs(amount);
        }

        let fullDate = dateStr;
        if (!dateStr.includes('/20') && !dateStr.includes('/19')) {
          const currentYear = new Date().getFullYear();
          fullDate = `${dateStr}/${currentYear}`;
        }

        const isValidAmount = amount !== 0 && !isNaN(amount);
        const isValidDescription = description && description.trim().length >= 2;
        
        if (isValidDescription && isValidAmount) {
          const transaction = {
            date: fullDate,
            description,
            amount
          };
          transactions.push(transaction);
          
          lastProcessedTransaction = `${fullDate} ${description} ${amount > 0 ? '+' : ''}${amount.toFixed(2)}`;
          
          if (inInternationalSection) {
            lastInternationalPurchaseDate = fullDate;
            console.log('Compra internacional processada', {
              date: fullDate,
              description: description,
              amount: amount
            });
          }
          
          const descUpper = description.toUpperCase();
          if (descUpper.includes('ESTORNO') && 
              descUpper.includes('ANUIDADE') && 
              descUpper.includes('DIF')) {
            console.log(`Última transação válida processada: "${lastProcessedTransaction}"`);
            console.log(`Esta é a transação #${transactions.length} - parando processamento`);
            foundLastValidTransaction = true;
            break;
          }
        }

        if (!foundLastValidTransaction) {
          continue;
        } else {
          break;
        }
      }

      if (foundLastValidTransaction) {
        console.log(`Parando processamento - última transação válida já encontrada`);
        break;
      }

      for (const pattern of stopPatterns) {
        if (pattern.test(line)) {
          console.log(`Seção de compras parceladas - próximas faturas encontrada: "${line}"`);
          shouldStop = true;
          break;
        }
      }
      if (shouldStop) {
        console.log(`Parando processamento - seção de próximas faturas detectada`);
        break;
      }

      if (lineLower.includes('total da fatura') 
          && !lineLower.includes('total da fatura anterior')
          && !lineLower.includes('total da fatura de compras parceladas')
          && !lineLower.includes('total da fatura - compras parceladas')) {
        const totalMatch = line.match(/(\d{1,3}(?:\.\d{3})*,\d{2})/);
        if (totalMatch) {
          totalFaturaValue = parseFloat(totalMatch[1].replace(/\./g, '').replace(',', '.'));
          console.log(`Total da fatura atual encontrado: "${line}" (R$ ${totalFaturaValue.toFixed(2)})`);
          console.log(`Parando processamento de transações - total da fatura encontrado`);
          if (lastProcessedTransaction) {
            console.log(`Última transação processada: "${lastProcessedTransaction}"`);
          }
          break;
        }
      }
    }

    if (foundLastValidTransaction) {
      console.log(`Processamento parado após a última transação válida (ESTORNO DE ANUIDADE DIF)`);
    }

    return transactions;
  }

  private async exportToTXT(
    transactions: Transaction[],
    outputPath: string
  ): Promise<void> {
    let content = 'DATA\t\tDESCRIÇÃO\t\t\t\t\tVALOR\n';
    content += '='.repeat(100) + '\n\n';

    let total = 0;
    transactions.forEach(t => {
      const desc = t.description.padEnd(50);
      const valor = `R$ ${t.amount.toFixed(2)}`.padStart(12);
      content += `${t.date}\t${desc}\t${valor}\n`;
      total += t.amount;
    });

    content += '\n' + '='.repeat(100) + '\n';
    content += `TOTAL: R$ ${total.toFixed(2)}\n`;
    content += `QUANTIDADE DE TRANSAÇÕES: ${transactions.length}\n`;

    fs.writeFileSync(outputPath, content, 'utf-8');
  }

  private async exportToExcel(
    transactions: Transaction[],
    outputPath: string
  ): Promise<void> {
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Transações');

    worksheet.columns = [
      { header: 'Data', key: 'date', width: 12 },
      { header: 'Descrição', key: 'description', width: 55 },
      { header: 'Valor', key: 'amount', width: 15 }
    ];

    worksheet.getRow(1).font = { bold: true, size: 12 };
    worksheet.getRow(1).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF0066CC' }
    };
    worksheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    worksheet.getRow(1).alignment = { vertical: 'middle', horizontal: 'center' };
    worksheet.getRow(1).height = 25;

    let totalAmount = 0;
    transactions.forEach(t => {
      worksheet.addRow({
        date: t.date,
        description: t.description,
        amount: t.amount
      });
      totalAmount += t.amount;
    });

    worksheet.getColumn('amount').numFmt = 'R$ #,##0.00';
    worksheet.getColumn('amount').alignment = { horizontal: 'right' };

    const lastRow = worksheet.lastRow!.number + 2;
    worksheet.getCell(`A${lastRow}`).value = 'TOTAL:';
    worksheet.getCell(`A${lastRow}`).font = { bold: true, size: 12 };
    worksheet.getCell(`C${lastRow}`).value = totalAmount;
    worksheet.getCell(`C${lastRow}`).numFmt = 'R$ #,##0.00';
    worksheet.getCell(`C${lastRow}`).font = { bold: true, size: 12 };
    worksheet.getCell(`C${lastRow}`).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFFFEB3B' }
    };

    await workbook.xlsx.writeFile(outputPath);
  }

  async processCreditCardInvoice(
    pdfPath: string,
    outputFormat: 'txt' | 'excel' | 'both' = 'excel',
    password?: string
  ): Promise<{ txtPath?: string; excelPath?: string; transactions: Transaction[] }> {
    try {
      if (!fs.existsSync(pdfPath)) {
        throw new Error(`Arquivo não encontrado: ${pdfPath}`);
      }

      console.log('Lendo PDF da fatura do Itaú...');
      if (password) {
        console.log('Usando senha fornecida para desbloquear PDF...');
      }
      
      const text = await this.extractTextFromPDF(pdfPath, password);

      console.log('Extraindo transações...');
      const transactions = this.parseTransactions(text);

      if (transactions.length === 0) {
        console.warn('Nenhuma transação encontrada.');
        console.log('Dica: Verifique se o PDF é realmente uma fatura do Itaú.');
        return { transactions: [] };
      }

      const outputDir = './excel';
      const baseName = path.basename(pdfPath, '.pdf');
      
      const result: { txtPath?: string; excelPath?: string; transactions: Transaction[] } = {
        transactions
      };

      if (outputFormat === 'txt' || outputFormat === 'both') {
        const txtPath = path.join(outputDir, `${baseName}_transacoes.txt`);
        await this.exportToTXT(transactions, txtPath);
        result.txtPath = txtPath;
        console.log(`TXT salvo: ${txtPath}`);
      }

      if (outputFormat === 'excel' || outputFormat === 'both') {
        const excelPath = path.join(outputDir, `${baseName}_transacoes.xlsx`);
        await this.exportToExcel(transactions, excelPath);
        result.excelPath = excelPath;
        console.log(`Excel salvo: ${excelPath}`);
      }

      const total = transactions.reduce((sum, t) => sum + t.amount, 0);
      console.log(`\n Resumo:`);
      console.log(`   • ${transactions.length} transações encontradas`);
      console.log(`   • Total: R$ ${total.toFixed(2)}`);

      return result;
    } catch (error) {
      console.error('Erro ao processar fatura:', error);
      throw error;
    }
  }

  async debugPDF(pdfPath: string, password?: string): Promise<void> {
    console.log('Modo Debug - Extraindo texto bruto do PDF...\n');
    if (password) {
      console.log('Usando senha fornecida...\n');
    }
    const text = await this.extractTextFromPDF(pdfPath, password);
    const debugPath = pdfPath.replace('.pdf', '_debug.txt');
    fs.writeFileSync(debugPath, text, 'utf-8');
    console.log(`Texto extraído salvo em: ${debugPath}`);
    console.log('\nPrimeiras 50 linhas:\n');
    console.log(text.split('\n').slice(0, 50).join('\n'));
  }
}

export default CreditCardInvoiceExtractor;