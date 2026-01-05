const puppeteer = require('puppeteer');

(async() =>{

    const browser = await puppeteer.launch({
        headless: false,
        args: [ '--start-maximized']
    });

    const page = await browser.newPage();


    await page.goto('https://transparencia.saocristovao.se.gov.br/');
    await new Promise((resolve) => setTimeout(resolve, 5000));
    await browser.close();
    
})();