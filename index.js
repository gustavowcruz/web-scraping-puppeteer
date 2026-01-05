const puppeteer = require('puppeteer');
const fs = require('fs');

const url = "https://www.mercadolivre.com.br/";
const searchFor = "stephen king";


(async () => {

  const browser = await puppeteer.launch({headless: false, defaultViewport: null, args: ['--start-maximized']});
  const page = await browser.newPage();
  console.log("navegando para a url:", url);

  await page.goto(url);

  await page.type('input[name="as_word"]', searchFor);
  await page.click('button[type="submit"]');

  await page.screenshot({path: 'search_results.png'});

  console.log("screenshot tirada da pagina de resultados de busca");

  const titulos = await page.evaluate(() => {
    const elementoTitulos = Array.from(document.querySelectorAll('li .poly-component__title-wrapper'));
    return elementoTitulos.map(titulo => titulo.innerText);
  });

  console.log("indo para a pagina 3");

  // Esperar o elemento estar disponível e visível
  await page.waitForSelector('a[aria-label="Vá para a página 3"]', { visible: true });
  
  // Scroll até o elemento e clicar
  await page.evaluate(() => {
    const elemento = document.querySelector('a[aria-label="Vá para a página 3"]');
    if (elemento) {
      elemento.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  });
  
  await new Promise(resolve => setTimeout(resolve, 1000));
  
  await Promise.all([
    page.waitForNavigation({ waitUntil: 'networkidle2' }),
    page.click('a[aria-label="Vá para a página 3"]')
  ]);

  console.log("pagina 3 carregada");
  await page.screenshot({path: 'search_results_page_3.png'});

  setTimeout(async () => {
    await browser.close();
  }, 5000);

})();