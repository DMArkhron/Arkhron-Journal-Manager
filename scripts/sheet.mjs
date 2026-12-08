// Register only a JournalEntry sheet. Native embedded page sheets remain available to the editor.
export function journalSheet(Base, { isEnabled, isWorldEntry, open }) {
  return class ArkhronJournalSheet extends Base {
    #canRedirect() {
      return isEnabled() && isWorldEntry(this.document);
    }

    async render(options, legacy = {}) {
      const config = typeof options === "boolean" ? { ...legacy, force: options } : (options ?? {});
      if (!config.force || config.anchor || config.mode === "edit" || !this.#canRedirect()) {
        return super.render(options, legacy);
      }
      const opened = await open(this.document, config.pageId);
      return opened ? this : super.render(options, legacy);
    }

    goToPage(pageId, options) {
      if (this.rendered || options?.anchor || !this.#canRedirect()) return super.goToPage(pageId, options);
      return open(this.document, pageId);
    }
  };
}
