/* Einstellungen des WRLL-Power-Ups. Keine Geheimnisse: App-Key und Google-Client-ID sind
   öffentliche Kennungen (stehen in jedem Power-Up im Browser). Tokens kommen NIE hierher. */
const CONFIG = {
  appName: "WRLL Folien",
  // API-Key des Power-Ups „WRLL Folien“ aus dem Trello-Admin-Portal (Jules trägt ihn ein)
  trelloAppKey: "3b91458d265da065f2c646d47e10308a",
  // OAuth-Client-ID aus der Google Cloud Console (Typ „Webanwendung“, Ursprung https://werkraum-landsberg.github.io)
  googleClientId: "847399024350-c7eoklceskgf6cfse1hcr49r2dhudqrk.apps.googleusercontent.com",
  // Fotoordner unter „02_Fotos/Videos Rohmaterial“ (Galerie zeigt alle auf einer Seite)
  ordner: {
    "Eingang": "1SlJjxo_I_vdc4r6_ZzJRh96okmxVVOVD",
    "Drehkurs": "1K-U7Hpl2glz8TMUv07gymlMr6MCieM2V",
    "Kurse & Workshops": "1n8sPlpcH4jwllis6KnodVtD7N-vtq0T0",
    "Werkstatt & Stücke": "1g-zZ4wV0BrICqrurA9x1-65ag47wKJJV",
    "Events & Markt": "1ImW1l3wbjerYeEjHfhUpfSm3a6bbDvN8",
    "Offene Werkstatt": "15-DSmwxFziJb97wereQcbRsKFgE2EXxt",
    "Mitglieder erzählen": "1UG4IKyvKu0bop9Z6L39VURQMY13lrIKN",
    "Kinderkurse": "1KvksrEEEvQrblfG0Q2aZG_xS99-5yfaO",
    "Kindergeburtstage": "1hPefwdVYccTqa5RY4WoaXtYo95PAJ2Vz"
  },
  // Kinderfotos nur in unkenntlich gemachter Fassung (Team-Regel 05.10.2026)
  kinderMuster: /kinder|baby/i,
  anonymMuster: /_anonym/i
};
