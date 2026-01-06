const puppeteer = require('puppeteer');
const fs = require('fs');

async function setupBrowser() {
  console.log('Configurando o navegador...');
  try {
    const browser = await puppeteer.launch({
      headless: false,
      args: ['--start-maximized'],
      defaultViewport: null
    });
    return browser;
  } catch (error) {
    console.error('Erro ao configurar o navegador:', error);
    return null;
  }
}

async function scrapeLeis(page, url) {
  try {
    await page.goto(url, { waitUntil: 'networkidle2', timeout: 60000 });
  } catch (error) {
    console.error(`Erro ao tentar carregar a URL: ${url}\n`, error);
    return [];
  }

  const allHrefs = [];
  console.log(`Acessando ${url}`);
  
  await new Promise(resolve => setTimeout(resolve, 3000));
  
  let pageIdx = 0;
  
  while (true) {
    try {
      console.log(`Coletando dados da página com data-dt-idx='${pageIdx}'...`);

      const tableSelector = '#table_contratos tbody tr';
      await page.waitForSelector(tableSelector, { 
        visible: true, 
        timeout: 15000 
      });

      const pageData = await page.evaluate(() => {
        const rows = Array.from(document.querySelectorAll('#table_contratos tbody tr'));
        return rows.map(row => {
          const cells = Array.from(row.querySelectorAll('th, td'));
          if (cells.length === 0) return null;

          const obj = {};
          cells.forEach((cell, idx) => {
            // textContent trimmed
            let text = (cell.textContent || '').trim();
            // normalize whitespace
            text = text.replace(/\s+/g, ' ');
            obj[`coluna_${idx + 1}`] = text;
            
            // Captura o link se existir
            const link = cell.querySelector('a[href]');
            if (link) {
              obj[`coluna_${idx + 1}_link`] = link.href;
            }
          });

          return obj;
        }).filter(item => item !== null);
      });
      
      if (pageData.length > 0) {
        console.log(`Encontrados ${pageData.length} itens nesta página.`);
        allHrefs.push(...pageData);
      } else {
        console.log('Nenhum item encontrado nesta página.');
      }

      const nextPageIdx = pageIdx + 1;
      const nextButtonSelector = `button.dt-paging-button[data-dt-idx="${nextPageIdx}"]`;
      
      const buttonExists = await page.$(nextButtonSelector);
      
      if (!buttonExists) {
        console.log(`Botão data-dt-idx='${nextPageIdx}' não encontrado. Chegou ao fim da paginação.`);
        break;
      }

      const isDisabled = await page.evaluate((selector) => {
        const button = document.querySelector(selector);
        return button && button.className.includes('disabled');
      }, nextButtonSelector);

      if (isDisabled) {
        console.log(`Botão data-dt-idx='${nextPageIdx}' está desabilitado. Fim da paginação.`);
        break;
      }

      console.log(`Clicando no botão data-dt-idx='${nextPageIdx}'...`);
      
      await page.evaluate((selector) => {
        const button = document.querySelector(selector);
        if (button) {
          button.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, nextButtonSelector);
      
      await new Promise(resolve => setTimeout(resolve, 500));
      
      await page.click(nextButtonSelector);
      
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      pageIdx = nextPageIdx;
      
    } catch (error) {
      if (error.name === 'TimeoutError') {
        console.log('Erro: A página demorou muito para carregar.');
      } else {
        console.log('Ocorreu um erro inesperado:', error.message);
      }
      break;
    }
  }

  return allHrefs;
}

(async () => {
  const targetUrl = 'https://transparencia.saocristovao.se.gov.br/GestaoFiscalPlanejamento/RCI';
  
  const browser = await setupBrowser();
  
  if (browser) {
    const page = await browser.newPage();
    
    const scrapedHrefs = await scrapeLeis(page, targetUrl);
    
    console.log('\n' + '='.repeat(30));
    console.log('--- COLETA CONCLUÍDA ---');
    console.log(`Total de links (hrefs) coletados: ${scrapedHrefs.length}`);
    
    if (scrapedHrefs.length > 0) {
      console.log('\n--- Amostra dos dados (primeiros 5) ---');
      scrapedHrefs.slice(0, 5).forEach(item => {
        console.log(item);
      });
      
      try {
        // Formata os dados como array PHP-like: ["coluna_1" => "...", "coluna_2" => "..."]
        const formattedData = scrapedHrefs.map(item => {
          const parts = Object.keys(item).map(k => {
            const v = String(item[k]).replace(/"/g, '\\"');
            return `"${k}" => "${v}"`;
          });
          return '[' + parts.join(', ') + ']';
        });

        fs.writeFileSync('links_contratos.txt', formattedData.join(',\n'), 'utf-8');
        console.log("\nDados salvos em 'links_contratos.txt'");
      } catch (error) {
        console.error('\nErro ao salvar arquivo:', error);
      }
    }

    await browser.close();
    console.log('Navegador fechado.');
  }
})().catch(error => {
  console.error('Erro na execução:', error);
  process.exit(1);
});