export const LANGUAGES = { en:"English", "pt-BR":"Português (Brasil)", es:"Español", ru:"Русский", de:"Deutsch", fr:"Français", it:"Italiano" };
const lines = {
  title:["Journal Manager","Gerenciador de Jornais","Gestor de diarios","Менеджер журналов","Journalverwaltung","Gestion des journaux","Gestore diari"],
  library:["Library","Biblioteca","Biblioteca","Библиотека","Bibliothek","Bibliothèque","Biblioteca"],
  search:["Search journals and pages","Buscar jornais e páginas","Buscar diarios y páginas","Поиск журналов и страниц","Journale und Seiten suchen","Rechercher des journaux et des pages","Cerca diari e pagine"],
  results:["Search results","Resultados da busca","Resultados de búsqueda","Результаты поиска","Suchergebnisse","Résultats de recherche","Risultati di ricerca"],
  favorites:["Bookmarks","Favoritos","Marcadores","Закладки","Lesezeichen","Signets","Segnalibri"],
  recent:["Recent","Recentes","Recientes","Недавние","Zuletzt geöffnet","Récents","Recenti"],
  tabs:["Open tabs","Abas abertas","Pestañas abiertas","Открытые вкладки","Offene Tabs","Onglets ouverts","Schede aperte"],
  close:["Close tab","Fechar aba","Cerrar pestaña","Закрыть вкладку","Tab schließen","Fermer l’onglet","Chiudi scheda"],
  pin:["Bookmark","Favoritar","Marcar","В закладки","Lesezeichen setzen","Ajouter un signet","Aggiungi segnalibro"],
  unpin:["Remove bookmark","Remover favorito","Quitar marcador","Удалить закладку","Lesezeichen entfernen","Retirer le signet","Rimuovi segnalibro"],
  native:["Open in Foundry","Abrir no Foundry","Abrir en Foundry","Открыть в Foundry","In Foundry öffnen","Ouvrir dans Foundry","Apri in Foundry"],
  pages:["Pages","Páginas","Páginas","Страницы","Seiten","Pages","Pagine"],
  empty:["Nothing to show here.","Nada para mostrar aqui.","Nada que mostrar aquí.","Здесь пока ничего нет.","Hier gibt es nichts anzuzeigen.","Rien à afficher ici.","Niente da mostrare qui."],
  select:["Choose a journal or find a page using search.","Escolha um jornal ou encontre uma página pela busca.","Elige un diario o encuentra una página con la búsqueda.","Выберите журнал или найдите страницу через поиск.","Wähle ein Journal oder suche eine Seite.","Choisissez un journal ou recherchez une page.","Scegli un diario o cerca una pagina."],
  media:["Open the page in Foundry to view its content.","Abra a página no Foundry para ver o conteúdo.","Abre la página en Foundry para ver su contenido.","Откройте страницу в Foundry для просмотра.","Öffne die Seite in Foundry, um den Inhalt zu sehen.","Ouvrez la page dans Foundry pour voir son contenu.","Apri la pagina in Foundry per vedere il contenuto."],
  unavailable:["This journal or page is unavailable.","Este jornal ou página não está disponível.","Este diario o página no está disponible.","Журнал или страница недоступны.","Dieses Journal oder diese Seite ist nicht verfügbar.","Ce journal ou cette page est indisponible.","Il diario o la pagina non è disponibile."]
};
export function translate(key, language) {
  const index = Math.max(0, Object.keys(LANGUAGES).indexOf(language));
  return lines[key]?.[index] ?? key;
}
