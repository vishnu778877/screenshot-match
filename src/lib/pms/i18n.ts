import i18n from "i18next";
import { initReactI18next } from "react-i18next";
i18n
  .use(initReactI18next)
  .init({
    lng: "en",
    fallbackLng: "en",
    interpolation: { escapeValue: false },
    resources: {
      en: {
        translation: { greeting: "Good afternoon, {{name}}", today: "Today", copilot: "Copilot" },
      },
      fr: {translation:{greeting:'Bonjour, {{name}}',today:"Aujourd’hui",copilot:'Copilot',Today:"Aujourd’hui",Decisions:'Décisions',Arrivals:'Arrivées',Departures:'Départs',Bookings:'Réservations',Rooms:'Chambres',Guests:'Clients',Settings:'Paramètres','My preferences':'Mes préférences','THE DAY':'LA JOURNÉE','THE HOTEL':"L’HÔTEL",'THE BUSINESS':"L’ACTIVITÉ",SETUP:'CONFIGURATION','Search, ask or tell…':'Rechercher…'}},
      de: {translation:{greeting:'Guten Tag, {{name}}',today:'Heute',copilot:'Copilot',Today:'Heute',Decisions:'Entscheidungen',Arrivals:'Anreisen',Departures:'Abreisen',Bookings:'Buchungen',Rooms:'Zimmer',Guests:'Gäste',Settings:'Einstellungen','My preferences':'Meine Einstellungen','THE DAY':'DER TAG','THE HOTEL':'DAS HOTEL','THE BUSINESS':'DAS GESCHÄFT',SETUP:'EINRICHTUNG','Search, ask or tell…':'Suchen…'}},
    },
  });
export default i18n;
