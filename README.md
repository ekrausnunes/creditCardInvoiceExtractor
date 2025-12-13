# 💳 Extrator de Fatura Itaú

Ferramenta automatizada para extrair transações de faturas de cartão de crédito em formato PDF e convertê-las para Excel ou TXT.

![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?style=for-the-badge&logo=typescript&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![License](https://img.shields.io/badge/license-MIT-green?style=for-the-badge)

## 📋 Sobre o Projeto

Este projeto automatiza a extração de dados de faturas de cartão de crédito em PDF, gerando planilhas Excel ou arquivos TXT organizados com:
- 📅 Data da transação
- 📝 Descrição do estabelecimento
- 💰 Valor da compra

Ideal para quem deseja organizar gastos, criar relatórios personalizados ou integrar com ferramentas de controle financeiro.

## ✨ Funcionalidades

- ✅ Extração automática de transações de PDFs do Itaucard
    - Futuramente outros bancos
- 📊 Exportação para Excel (.xlsx) com formatação profissional
- 📄 Exportação para TXT tabulado
- 🧹 Filtros inteligentes que removem totais, juros e duplicatas
- 🎯 Cálculo automático de totais
- 🔍 Modo debug para análise de PDFs
- 🚀 Processamento rápido e eficiente

## 🎯 Exemplo de Saída

### Excel gerado:
| Data       | Descrição                    | Valor      |
|------------|------------------------------|------------|
| 07/10/2025 | MERCADO EXTRA.COM           | R$ 149,90  |
| 08/10/2025 | UBER *TRIP                   | R$ 23,50   |
| 10/10/2025 | NETFLIX.COM                  | R$ 39,90   |
| **TOTAL:** |                              | **R$ 213,30** |

## 🚀 Começando

### Pré-requisitos

- Node.js 16+ instalado
- pnpm instalado (npm install -g pnpm)
- PDF da fatura do Itaú

### Instalação

1. Clone o repositório:
```bash
git clone https://github.com/seu-usuario/creditCardInvoiceExtractor.git
cd creditCardInvoiceExtractor
```

2. Instale as dependências:
```bash
pnpm install
```

3. Coloque seu PDF na pasta /pdfs e no arquivo .env do projeto coloque o nome no PDF_PATH:
PDF_PATH=/pdfs/fatura.pdf

4. Execute o extrator:
```bash
pnpm start
```

## 📖 Como Usar

### Uso Básico

```typescript
import CreditCardInvoiceExtractor from './extractor';

const extrator = new CreditCardInvoiceExtractor();

// Gera arquivo Excel
await extrator.processCreditCardInvoice('./fatura_itau.pdf', 'excel');
```

### Opções de Exportação

```typescript
await extrator.processCreditCardInvoice('./fatura.pdf', 'txt');
await extrator.processCreditCardInvoice('./fatura.pdf', 'both');
```

### Modo Debug

Se as transações não forem extraídas corretamente:

## 🛠️ Tecnologias Utilizadas

- **TypeScript** - Linguagem principal
- **Node.js** - Runtime
- **pdf-parse** - Extração de texto de PDFs
- **ExcelJS** - Geração de planilhas Excel
- **tsx** - Execução de TypeScript

## 📁 Estrutura do Projeto

```
extrator-fatura-itau/
├── src/
│   ├── extractor.ts      # Classe principal do extrator
│   └── index.ts          # Exemplo de uso
├── package.json
├── tsconfig.json
├── README.md
├── pdfs/
    └── fatura_itau.pdf       # Seu PDF (não commitado)
```

## 🔧 Configuração

### Scripts disponíveis:

```json
{
  "start": "tsx src/index.ts",        // Executa o extrator
  "build": "tsc",                     // Compila TypeScript
}
```

## ⚙️ Personalização

O código está otimizado para faturas do Itaucard, mas pode ser adaptado para outros bancos ajustando as regex em `parseTransactions()`:

```typescript
// Ajuste estes padrões conforme necessário
const datePattern = /^(\d{2}\/\d{2}(?:\/\d{2,4})?)/;
const amountPattern = /(\d{1,3}(?:\.\d{3})*,\d{2})\s*$/;
```

## 🤝 Contribuindo

Contribuições são bem-vindas! Sinta-se à vontade para:

1. Fazer um Fork do projeto
2. Criar uma branch para sua feature (`git checkout -b feature/MinhaFeature`)
3. Commit suas mudanças (`git commit -m 'Adiciona MinhaFeature'`)
4. Push para a branch (`git push origin feature/MinhaFeature`)
5. Abrir um Pull Request

### Ideias para Contribuição:
- ✨ Suporte para outros bancos (Nubank, Bradesco, etc.)
- 📊 Geração de gráficos e relatórios
- 🏷️ Categorização automática de gastos
- 🌐 Interface web

## 📝 Licença

Este projeto está sob a licença MIT. Veja o arquivo [LICENSE](LICENSE) para mais detalhes.

## ⚠️ Aviso Legal

Esta ferramenta é fornecida "como está" e destina-se apenas para uso pessoal. Sempre proteja seus documentos financeiros e informações sensíveis. Não compartilhe PDFs de faturas publicamente.

## 🙋‍♂️ Suporte

Se encontrar problemas ou tiver dúvidas:
- 🐛 Abra uma [Issue](https://github.com/seu-usuario/extrator-fatura-itau/issues)
- 💬 Inicie uma [Discussion](https://github.com/seu-usuario/extrator-fatura-itau/discussions)

## 🌟 Reconhecimentos

- Comunidade Node.js
- Mantenedores do pdf-parse e ExcelJS
- Usuários que contribuem com feedback e melhorias

---

⭐ Se este projeto foi útil para você, considere dar uma estrela!

**Desenvolvido com ❤️ para facilitar o controle financeiro pessoal**

---
