const ELEMENTS = new Set(("a abbr b blockquote br caption code col colgroup dd del div dl dt em figcaption figure h1 h2 h3 h4 h5 h6 hr i img kbd li mark ol p pre s section small source span strong sub sup table tbody td th thead tfoot tr u ul video").split(" "));
const ATTRIBUTES = new Set(["alt", "title", "colspan", "rowspan", "scope", "lang", "dir", "start"]);
const PROFILE_CLASSES = new Set(["ajm-profile","ajm-profile-simple","ajm-profile-art","ajm-profile-body",
  "ajm-profile-subtitle","ajm-profile-description","ajm-profile-notes","secret"]);

export function readableFragment(html, isGM, dom = document) {
  const template = dom.createElement("template");
  template.innerHTML = String(html ?? "");
  const hidden = isGM ? "" : ",.secret,.gm-only,[data-visibility='gm']";
  template.content.querySelectorAll("script,style,template,[hidden]" + hidden).forEach(element => element.remove());
  return template;
}

export function mediaUrl(value, base, route = url => url) {
  if (typeof value !== "string" || !value.trim()) return "";
  try {
    const raw = value.trim();
    const url = new URL(/^[a-z][a-z\d+.-]*:|^\/|^[#?]/i.test(raw) ? raw : route(raw), base);
    return (url.protocol === "https:" || url.protocol === "http:") && !url.username && !url.password ? url.href : "";
  } catch { return ""; }
}

export function videoEmbed(src, start = 0) {
  if (!src) return "";
  const url = new URL(src);
  const host = url.hostname.toLowerCase();
  const segments = url.pathname.split("/").filter(Boolean);
  if (["youtube.com","www.youtube.com","m.youtube.com","www.youtube-nocookie.com","youtu.be"].includes(host)) {
    const id = host === "youtu.be" ? segments[0] : url.searchParams.get("v") ??
      (["embed","shorts","live"].includes(segments[0]) ? segments[1] : "");
    if (!/^[\w-]{11}$/.test(id ?? "")) return "";
    const seconds = Math.max(0, Math.floor(Number(start) || Number(url.searchParams.get("start")) || 0));
    return `https://www.youtube-nocookie.com/embed/${id}${seconds ? "?start=" + seconds : ""}`;
  }
  if (["vimeo.com","www.vimeo.com","player.vimeo.com"].includes(host)) {
    const id = segments.at(-1);
    return /^\d+$/.test(id ?? "") ? `https://player.vimeo.com/video/${id}` : "";
  }
  return "";
}

export function formatText(html, { isGM, base, route, dom = document }) {
  const input = readableFragment(html, isGM, dom);
  const output = dom.createElement("template");
  const inert = output.content.ownerDocument;
  function copy(node, parent) {
    if (node.nodeType === 3) {
      parent.append(inert.createTextNode(node.textContent));
      return;
    }
    if (node.nodeType !== 1) return;
    const tag = node.localName.toLowerCase();
    if (tag === "iframe") {
      const src = videoEmbed(mediaUrl(node.getAttribute("src"), base, route));
      if (!src) return;
      const embed = inert.createElement("iframe");
      embed.src = src;
      embed.loading = "lazy";
      embed.title = node.getAttribute("title") || "Video";
      embed.setAttribute("sandbox", "allow-scripts allow-same-origin allow-presentation");
      embed.setAttribute("allowfullscreen", "");
      parent.append(embed);
      return;
    }
    if (!ELEMENTS.has(tag)) {
      if (node.namespaceURI === "http://www.w3.org/1999/xhtml") for (const child of node.childNodes) copy(child, parent);
      return;
    }
    const element = inert.createElement(tag);
    const classes = [...node.classList].filter(name => PROFILE_CLASSES.has(name));
    if (classes.length) element.className = classes.join(" ");
    for (const attr of node.attributes) {
      if (ATTRIBUTES.has(attr.name)) element.setAttribute(attr.name, attr.value);
    }
    const urlAttr = { a:"href", img:"src", video:"src", source:"src" }[tag];
    if (urlAttr) {
      const src = mediaUrl(node.getAttribute(urlAttr), base, route);
      if (src) element.setAttribute(urlAttr, src);
      else if (tag === "img" || tag === "source") return;
    }
    if (tag === "img") element.loading = "lazy";
    if (tag === "video") {
      element.controls = true;
      element.preload = "metadata";
      const poster = mediaUrl(node.getAttribute("poster"), base, route);
      if (poster) element.poster = poster;
    }
    if (tag === "a") { element.target = "_blank"; element.rel = "noopener noreferrer"; }
    parent.append(element);
    for (const child of node.childNodes) copy(child, element);
  }
  for (const child of input.content.childNodes) copy(child, output.content);
  return output.innerHTML;
}

export function pageImage(page, { base, route, dom = document }) {
  const content = page.type === "text" ? readableFragment(page.text?.content, false, dom).content : null;
  const image = content?.querySelector(".ajm-profile-art img") ?? content?.querySelector("img[src]");
  return mediaUrl(page.type === "image" ? page.src : image?.getAttribute("src"), base, route);
}

export function pageContent(page, options) {
  if (!page) return null;
  if (page.type === "text") return { text: true, html: formatText(page.text?.content, options) };
  const src = mediaUrl(page.src, options.base, options.route);
  if (!src) return null;
  if (page.type === "image") return { image: true, src, caption: page.image?.caption ?? "" };
  if (page.type === "video") {
    const timestamp = Math.max(0, Number(page.video?.timestamp) || 0);
    const embedded = videoEmbed(src, timestamp);
    return embedded ? { embed: true, src: embedded } :
      { video: true, src, timestamp, loop: Boolean(page.video?.loop), volume: Math.max(0, Math.min(1, page.video?.volume ?? 1)) };
  }
  return null;
}
