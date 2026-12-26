type Choice = {
  option: HTMLOptionElement;
  group: HTMLOptGroupElement | null;
  text: string;
  match: string;
  disabled: boolean;
};

const minimumOptions = 6;

function normalize(value: string) {
  return value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("ro");
}

function fieldName(select: HTMLSelectElement) {
  const labelledBy = select.getAttribute("aria-labelledby")?.trim().split(/\s+/)
    .map(id => document.getElementById(id)?.textContent?.trim()).filter(Boolean).join(" ");
  const labels = Array.from(select.labels ?? [], label => {
    const text = label.cloneNode(true) as HTMLElement;
    text.querySelectorAll("select, input, button").forEach(control => control.remove());
    return text.textContent?.trim();
  }).filter(Boolean).join(" ");
  return labelledBy || select.getAttribute("aria-label") || labels || select.title;
}

function searchable(target: EventTarget | null): target is HTMLSelectElement {
  return target instanceof HTMLSelectElement && !target.multiple && target.size <= 1
    && !target.matches(":disabled, [data-native-select]") && (target.options.length >= minimumOptions || (target.hasAttribute("data-searchable-select") && target.options.length > 1));
}

/** Keep the original select as the source of validity, form values and change events. */
export function installSearchableSelects() {
  if (!HTMLElement.prototype.showPopover) return;
  const lifecycle = new AbortController();
  const capture = { capture: true, signal: lifecycle.signal };
  let current: { select: HTMLSelectElement; close: (restoreFocus?: boolean) => void } | undefined;

  function open(select: HTMLSelectElement, initial = "") {
    current?.close();
    const listeners = new AbortController();
    const { signal } = listeners;
    const popup = document.createElement("div");
    const search = document.createElement("input");
    const list = document.createElement("ul");
    const empty = document.createElement("p");
    const field = fieldName(select);
    const listId = "estbike-select-search-results";
    const tabIndex = select.getAttribute("tabindex");
    const ariaHidden = select.getAttribute("aria-hidden");
    const viewport = window.visualViewport;
    let choices: Choice[] = [];
    let shown: Choice[] = [];
    let active = -1;

    popup.className = "select-search";
    popup.setAttribute("popover", "manual");
    search.type = "search";
    search.autocomplete = "off";
    search.placeholder = "Caută o opțiune…";
    search.value = initial;
    search.setAttribute("role", "combobox");
    search.setAttribute("aria-label", field ? "Caută în " + field : "Caută o opțiune");
    search.setAttribute("aria-autocomplete", "list");
    search.setAttribute("aria-expanded", "true");
    search.setAttribute("aria-controls", listId);
    list.id = listId;
    list.setAttribute("role", "listbox");
    list.setAttribute("aria-label", field || "Opțiuni");
    empty.setAttribute("role", "status");
    empty.textContent = "Nicio opțiune găsită.";
    popup.append(search, list, empty);
    (select.closest("label") ?? select).after(popup);
    select.tabIndex = -1;
    current = { select, close };

    const observer = new MutationObserver(() => {
      if (!select.isConnected || !popup.isConnected || select.matches(":disabled")) close();
      else refresh();
    });

    function close(restoreFocus = false) {
      listeners.abort();
      observer.disconnect();
      popup.remove();
      if (tabIndex === null) select.removeAttribute("tabindex");
      else select.setAttribute("tabindex", tabIndex);
      if (ariaHidden === null) select.removeAttribute("aria-hidden");
      else select.setAttribute("aria-hidden", ariaHidden);
      if (current?.select === select) current = undefined;
      if (restoreFocus && select.isConnected) select.focus({ preventScroll: true });
    }

    function position() {
      const bounds = select.getBoundingClientRect();
      if (!(bounds.width && bounds.height)) return close();
      const width = viewport?.width ?? window.innerWidth;
      const height = viewport?.height ?? window.innerHeight;
      const offsetLeft = viewport?.offsetLeft ?? 0;
      const offsetTop = viewport?.offsetTop ?? 0;
      const above = bounds.bottom - offsetTop;
      const below = offsetTop + height - bounds.top;
      const opensAbove = below < 220 && above > below;
      const popupWidth = Math.min(Math.max(bounds.width, 208), width - 16);
      popup.dataset.above = String(opensAbove);
      popup.style.width = popupWidth + "px";
      popup.style.left = Math.max(offsetLeft + 8, Math.min(bounds.left, offsetLeft + width - popupWidth - 8)) + "px";
      popup.style.top = (opensAbove ? bounds.bottom : Math.max(bounds.top, offsetTop + 8)) + "px";
      popup.style.setProperty("--select-list-space", Math.max(60, (opensAbove ? above : below) - 55) + "px");
    }

    function setActive(index: number, scroll = true) {
      if (active >= 0) document.getElementById(listId + "-" + active)?.removeAttribute("data-active");
      active = index;
      search.removeAttribute("aria-activedescendant");
      if (active < 0) return;
      const id = listId + "-" + active;
      const row = document.getElementById(id);
      search.setAttribute("aria-activedescendant", id);
      row?.setAttribute("data-active", "");
      if (scroll) row?.scrollIntoView({ block: "nearest" });
    }

    function render() {
      const terms = normalize(search.value).trim().split(/\s+/).filter(Boolean);
      shown = choices.filter(choice => terms.every(term => choice.match.includes(term)));
      const rows = document.createDocumentFragment();
      let previousGroup: HTMLOptGroupElement | null = null;
      let groupRows = rows as ParentNode;
      shown.forEach(({ option, group, text, disabled }, index) => {
        if (previousGroup !== group) {
          groupRows = rows;
          if (group) {
            const section = document.createElement("li");
            const title = document.createElement("span");
            const options = document.createElement("ul");
            section.setAttribute("role", "presentation");
            title.textContent = group.label;
            title.setAttribute("aria-hidden", "true");
            options.setAttribute("role", "group");
            options.setAttribute("aria-label", group.label);
            section.append(title, options);
            rows.append(section);
            groupRows = options;
          }
          previousGroup = group;
        }
        const row = document.createElement("li");
        row.textContent = text;
        row.id = listId + "-" + index;
        row.dataset.index = String(index);
        row.setAttribute("role", "option");
        row.setAttribute("aria-selected", String(option.selected));
        if (disabled) row.setAttribute("aria-disabled", "true");
        groupRows.append(row);
      });
      list.replaceChildren(rows);
      list.scrollTop = 0;
      empty.hidden = shown.length !== 0;
      setActive(-1);
    }

    function refresh() {
      choices = Array.from(select.options).flatMap(option => {
        const group = option.parentElement instanceof HTMLOptGroupElement ? option.parentElement : null;
        if (option.hidden || group?.hidden) return [];
        return [{ option, group, text: option.label, match: normalize(option.label + " " + (group?.label ?? "")),
          disabled: option.disabled || Boolean(group?.disabled) }];
      });
      render();
    }

    function choose(index: number) {
      const choice = shown[index];
      if (!choice || choice.disabled || !select.contains(choice.option)) return;
      const changed = !choice.option.selected;
      select.selectedIndex = choice.option.index;
      close(true);
      if (changed) {
        select.dispatchEvent(new Event("input", { bubbles: true }));
        select.dispatchEvent(new Event("change", { bubbles: true }));
      }
    }

    function keydown(event: KeyboardEvent) {
      if (event.isComposing) return;
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        close(true);
      } else if (event.key === "Tab") {
        close(true);
      } else if (event.key === "Enter") {
        event.preventDefault();
        if (active >= 0) choose(active);
        else {
          const query = normalize(search.value).trim();
          const matches = shown.map((choice, index) => choice.disabled ? -1 : index).filter(index => index >= 0);
          const exact = matches.filter(index => normalize(shown[index].text).trim() === query);
          if (exact.length === 1) choose(exact[0]);
          else if (matches.length === 1) choose(matches[0]);
        }
      } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        const direction = event.key === "ArrowDown" ? 1 : -1;
        for (let index = active < 0 && direction < 0 ? shown.length - 1 : active + direction;
          index >= 0 && index < shown.length; index += direction) {
          if (shown[index].disabled) continue;
          setActive(index);
          break;
        }
      }
    }

    search.addEventListener("input", render, { signal });
    search.addEventListener("keydown", keydown, { signal });
    list.addEventListener("mousedown", event => event.preventDefault(), { signal });
    list.addEventListener("click", event => {
      const option = event.target instanceof Element && event.target.closest<HTMLElement>("[data-index]");
      if (option) choose(Number(option.dataset.index));
    }, { signal });
    document.addEventListener("pointerdown", event => {
      if (event.target instanceof Node && !popup.contains(event.target) && event.target !== select) close();
    }, { capture: true, signal });
    document.addEventListener("focusin", event => {
      if (event.target instanceof Node && !popup.contains(event.target) && event.target !== select) close();
    }, { signal });
    document.addEventListener("reset", event => { if (event.target === select.form) close(); }, { signal });
    document.addEventListener("scroll", event => {
      if (!(event.target instanceof Node && popup.contains(event.target))) position();
    }, { capture: true, signal });
    window.addEventListener("resize", position, { signal });
    window.addEventListener("popstate", () => close(), { signal });
    viewport?.addEventListener("resize", position, { signal });
    viewport?.addEventListener("scroll", position, { signal });
    observer.observe(select, { subtree: true, childList: true, characterData: true, attributes: true });
    refresh();
    position();
    if (signal.aborted) return;
    popup.showPopover();
    search.focus({ preventScroll: true });
    select.setAttribute("aria-hidden", "true");
  }

  document.addEventListener("mousedown", event => {
    if (event.button === 0 && searchable(event.target) && !event.defaultPrevented) event.preventDefault();
  }, capture);
  document.addEventListener("click", event => {
    if (!searchable(event.target) || event.defaultPrevented) return;
    event.preventDefault();
    if (current?.select === event.target) current.close(true);
    else open(event.target);
  }, capture);
  document.addEventListener("keydown", event => {
    if (!searchable(event.target) || event.defaultPrevented || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
    if (![" ", "Enter", "ArrowDown", "ArrowUp", "F4"].includes(event.key) && event.key.length !== 1) return;
    event.preventDefault();
    open(event.target, event.key.length === 1 && event.key !== " " ? event.key : "");
  }, capture);

  return () => {
    lifecycle.abort();
    current?.close();
  };
}
