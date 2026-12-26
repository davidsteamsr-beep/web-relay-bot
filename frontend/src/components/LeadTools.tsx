import { useContext, useEffect, useRef, useState } from "react";
import { Screen } from "../lib/screen";
import { SearchInput } from "./ui";
import { formatDate } from "../lib/format";
import type { Lead } from "../lib/types";

export function useLeadSearch(items: Lead[], total: number, busy: boolean, more: () => void) {
  const [query, setQuery] = useState("");
  const term = query.trim().toLocaleLowerCase();
  const digits = term.replace(/\D/g, "");
  const results = !term ? items : items.filter(lead =>
    [lead.business_name, lead.address, lead.phone, lead.contact_person, lead.note,
      lead.niche, lead.messenger_contact, lead.owner?.first_name, lead.owner?.username]
      .some(field => field?.toLocaleLowerCase().includes(term)) ||
    (!!digits && /^[+\d ()-]+$/.test(term) && lead.phone.replace(/\D/g, "").includes(digits)));
  // Search within the authorised, filtered list. Pull subsequent pages
  // serially until there are enough hits, and stop on a stalled request.
  const { active } = useContext(Screen);
  const attempted = useRef("");
  const loader = useRef(more);
  loader.current = more;
  useEffect(() => {
    if (!items.length || !term) attempted.current = "";
    if (!active || busy || !items.length || items.length >= total || term.length < 2 ||
      results.length >= 10) return;
    const key = term + ":" + items.length;
    if (attempted.current === key) return;
    const timer = window.setTimeout(() => {
      attempted.current = key;
      loader.current();
    }, 350);
    return () => clearTimeout(timer);
  }, [term, items.length, results.length, total, active, busy]);
  const search = <div className="mb-3">
    <SearchInput placeholder="Компания, телефон, заметка" value={query} onChange={setQuery}/>
    {term && <p className="mt-2 text-xs text-chrome-400" role="status">Найдено {results.length} · Проверено {items.length} из {total}</p>}
  </div>;
  return { results, search };
}

export function History({lead}: {lead: Lead}) {
  return <div className="lead-history">
    {lead.note && <div><b>Заметка</b><p>{lead.note}</p></div>}
    <b>История</b>
    <p>Создан · {formatDate(lead.created_at)}</p>
    {lead.status_changed_at && <p>{lead.status_label} · {formatDate(lead.status_changed_at)}</p>}
  </div>;
}