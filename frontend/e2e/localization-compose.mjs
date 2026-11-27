import {chromium} from 'playwright';
import assert from 'node:assert/strict';

const base=process.env.QA_URL??'http://localhost:18088';
const browser=await chromium.launch({headless:true,channel:'chrome'});
const context=await browser.newContext({viewport:{width:1280,height:900}});
const page=await context.newPage();
page.setDefaultTimeout(15000);
try{
 await page.goto(base);
 await page.getByLabel('Proponi il salvataggio nel gestore password del browser').uncheck();
 await page.getByLabel('Chiave di accesso',{exact:true}).fill('qa-installation-gate');
 await page.getByRole('button',{name:'Continua',exact:true}).click();
 await page.getByLabel('Email',{exact:true}).fill('qa@example.org');
 await page.getByLabel('Password',{exact:true}).fill('qa-password-long');
 await page.getByRole('button',{name:'Accedi',exact:true}).click();
 await page.getByRole('heading',{name:/Ciao,/}).waitFor();
 await page.getByRole('button',{name:'Impostazioni',exact:true}).first().click();
 await page.getByRole('tab',{name:/Amministrazione/}).click();
 await page.getByText('Politiche di sicurezza e limiti',{exact:true}).click();
 const enabled=page.getByLabel(/Abilita lingue aggiuntive/);
 assert.equal(await enabled.isDisabled(),false,'Super Admin can control localization');
 await enabled.check();
 await page.getByRole('button',{name:'Salva politiche',exact:true}).click();
 await page.getByText('Operazione registrata.',{exact:true}).waitFor();
 assert.equal((await(await page.request.get(base+'/api/v1/auth/me')).json()).features.localization_enabled,true);
 await page.getByRole('tab',{name:'Lingua',exact:true}).waitFor();
 await page.getByRole('tab',{name:'Lingua',exact:true}).click();
 const expected={
  en:{heading:'Settings',label:'Account language',tab:'Language',tabs:['My account','Security','Notifications','Appearance','Language','Integrations','Administration'],tablist:'Settings sections',scope:'Personal settings',description:'Your language choice syncs across your devices.',overview:'Overview',menu:'Open menu',help:'Help and information',expense:'Add expense'},
  es:{heading:'Configuración',label:'Idioma de la cuenta',tab:'Idioma',tabs:['Mi cuenta','Seguridad','Notificaciones','Apariencia','Idioma','Integraciones','Administración'],tablist:'Secciones de configuración',scope:'Configuración personal',description:'El idioma elegido se sincroniza en tus dispositivos.',overview:'Resumen',menu:'Abrir menú',help:'Ayuda e información',expense:'Añadir gasto'},
  fr:{heading:'Paramètres',label:'Langue du compte',tab:'Langue',tabs:['Mon compte','Sécurité','Notifications','Apparence','Langue','Connexions','Administration'],tablist:'Sections des paramètres',scope:'Paramètres personnels',description:'La langue choisie est synchronisée sur vos appareils.',overview:'Vue d’ensemble',menu:'Ouvrir le menu',help:'Aide et informations',expense:'Ajouter une dépense'},
  it:{heading:'Impostazioni',label:'Lingua dell’account',tab:'Lingua',tabs:['Il mio account','Sicurezza','Notifiche','Aspetto','Lingua','Collegamenti','Amministrazione'],tablist:'Sezioni delle impostazioni',scope:'Impostazioni personali',description:'La lingua scelta si sincronizza sui tuoi dispositivi.',overview:'Panoramica',menu:'Apri menu',help:'Guida e informazioni',expense:'Aggiungi spesa'}
 };
 for(const locale of ['en','es','fr','it']){
   const selector=page.locator('#settings-panel-language section.settings-panel select');
   assert.equal(await selector.count(),1,'account language selector is present');
   await selector.selectOption(locale);
   await page.waitForFunction(code=>document.documentElement.lang===code,locale);
   await page.getByRole('heading',{name:expected[locale].heading,exact:true}).waitFor();
   await page.getByRole('heading',{name:expected[locale].label,exact:true}).waitFor();
   await page.getByRole('tablist',{name:expected[locale].tablist,exact:true}).waitFor();
   for(const tab of expected[locale].tabs)await page.getByRole('tab',{name:tab}).waitFor();
   await page.getByText(expected[locale].scope,{exact:true}).waitFor();
   await page.getByText(expected[locale].description,{exact:true}).waitFor();
   const account=await(await page.request.get(base+'/api/v1/auth/me')).json();
   assert.equal(account.locale,locale,`${locale} preference persisted on server`);
   await page.getByRole('button',{name:expected[locale].overview,exact:true}).first().click();
   await page.getByRole('button',{name:/Prova localizzazione/}).first().click();
   await page.getByRole('heading',{name:'Prova localizzazione',exact:true}).waitFor();
   await page.getByRole('button',{name:expected[locale].expense,exact:true}).waitFor();
   await page.setViewportSize({width:390,height:844});
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'mobile group view has no horizontal overflow');
   await page.getByRole('button',{name:expected[locale].menu,exact:true}).click();
   await page.getByRole('button',{name:expected[locale].help,exact:true}).last().click();
   await page.getByRole('heading',{name:expected[locale].help,exact:true}).waitFor();
   await page.setViewportSize({width:1280,height:900});
   await page.reload();
   await page.waitForFunction(code=>document.documentElement.lang===code,locale);
   await page.getByRole('button',{name:expected[locale].heading,exact:true}).first().waitFor();
   assert.equal((await(await page.request.get(base+'/api/v1/auth/me')).json()).locale,locale);
   console.log(`PASS: ${locale} catalog, translated settings, account persistence and reload`);
   if(locale!=='it'){
     await page.getByRole('button',{name:expected[locale].heading,exact:true}).first().click();
     await page.getByRole('heading',{name:expected[locale].heading,exact:true}).waitFor();
     await page.getByRole('tab',{name:expected[locale].tab,exact:true}).click();
   }
 }
 console.log('PASS: localization Super Admin switch and four-language Compose browser flow');
}finally{await browser.close()}
