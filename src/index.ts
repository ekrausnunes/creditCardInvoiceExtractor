import CreditCardInvoiceExtractor from './extractor';
import * as readline from 'readline';
import 'dotenv/config';

interface ProcessEnv {
  PDF_PATH: string;
  PDF_PASSWORD?: string;
}

function askPassword(): Promise<string> {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });

  return new Promise((resolve) => {
    rl.question('Digite a senha do PDF (últimos 4 dígitos do CPF): ', (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

async function main() {
  const extractor = new CreditCardInvoiceExtractor();
  const pdfPath = process.env.PDF_PATH;
  const password = process.env.PDF_PASSWORD;
  if (!pdfPath) {
    console.error('ERRO CRÍTICO: Variável PDF_PATH não definida no arquivo .env');
    process.exit(1);
  }
  // const password = await askPassword();
  console.log('Extrator de Fatura Itaú\n');
  
  try {
    console.log('Tentando abrir PDF sem senha...');
    try {
      await extractor.processCreditCardInvoice(pdfPath, 'excel');
      console.log('\n PDF processado com sucesso sem senha!');
      return;
    } catch (errorWithoutPassword: any) {
      const needsPassword = errorWithoutPassword.message?.includes('senha') || 
                           errorWithoutPassword.message?.includes('password') ||
                           errorWithoutPassword.code === 1;
      
      if (needsPassword) {
        console.log('PDF requer senha. Tentando com a senha fornecida...\n');
      } else {
        throw errorWithoutPassword;
      }
    }
    
    await extractor.processCreditCardInvoice(pdfPath, 'excel', password);   
  } catch (error) {
    if (error instanceof Error) {
      console.error('\n Erro:', error.message);
      
      if (error.message.includes('senha') || error.message.includes('password')) {
        console.log('\n Dicas para encontrar a senha:');
        console.log('   1. Últimos 4 dígitos do CPF (mais comum)');
        console.log('   2. Primeiros 4 dígitos do CPF');
        console.log('   3. Data de nascimento (DDMMAAAA)');
        console.log('   4. Tente abrir o PDF no Adobe Reader para confirmar');
        console.log(`\n Senha atual configurada: "${password}"`);
        console.log(' Edite src/index.ts para alterar a senha ou use a função askPassword()');
        console.log('\n Execute novamente: pnpm start');
      }
    }
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}