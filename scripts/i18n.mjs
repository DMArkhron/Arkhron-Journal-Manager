export const LANGUAGES = { en:"English", "pt-BR":"Português (Brasil)", es:"Español", ru:"Русский", de:"Deutsch", fr:"Français", it:"Italiano" };
const lines = {
  defaultReader:["Use as the default journal reader","Usar como leitor padrão de Jornais","Usar como lector de diarios predeterminado","Использовать как основной просмотрщик журналов","Als Standard-Journalleser verwenden","Utiliser comme lecteur de journaux par défaut","Usa come lettore di diari predefinito"],
  defaultHint:["Open world journals in Arkhron. The native editor remains available from the workspace.","Abre os jornais do mundo no Arkhron. O editor nativo continua disponível no painel.","Abre los diarios del mundo en Arkhron. El editor nativo sigue disponible.","Открывает журналы мира в Arkhron. Встроенный редактор остаётся доступен.","Öffnet Weltjournale in Arkhron. Der native Editor bleibt verfügbar.","Ouvre les journaux du monde dans Arkhron. L’éditeur natif reste disponible.","Apre i diari del mondo in Arkhron. L’editor nativo resta disponibile."],
  type:["Page type","Tipo de página","Tipo de página","Тип страницы","Seitentyp","Type de page","Tipo di pagina"],
  folder:["Folder","Pasta","Carpeta","Папка","Ordner","Dossier","Cartella"],
  allTypes:["All types","Todos os tipos","Todos los tipos","Все типы","Alle Typen","Tous les types","Tutti i tipi"],
  allFolders:["All folders","Todas as pastas","Todas las carpetas","Все папки","Alle Ordner","Tous les dossiers","Tutte le cartelle"],
  unfiled:["No folder","Sem pasta","Sin carpeta","Без папки","Ohne Ordner","Sans dossier","Senza cartella"],
  text:["Text","Texto","Texto","Текст","Text","Texte","Testo"],
  image:["Images","Imagens","Imágenes","Изображения","Bilder","Images","Immagini"],
  video:["Videos","Vídeos","Vídeos","Видео","Videos","Vidéos","Video"],
  pdf:["PDF","PDF","PDF","PDF","PDF","PDF","PDF"],
  other:["Other","Outros","Otros","Другие","Andere","Autres","Altri"],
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
