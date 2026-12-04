
"use strict";
const isAndroidApp = location.origin === "https://appassets.androidplatform.net";
document.documentElement.classList.toggle("android-app", isAndroidApp);
let seed = JSON.parse(document.querySelector("#seed").textContent);
const storageKey = "payload-defense-tracker-v1";
const $ = id => document.getElementById(id);
const names = new Intl.DisplayNames(["en"], {type:"region"});
let investmentRounds = [];
const categories = ["Drones", "Counter-Drones", "Ground Robotics", "Airspace Management",
  "Navigation & Communications", "Command & Control", "Weapons & Fire Control",
  "Satellite Platforms & Payloads", "Launch & Space Logistics",
  "Satellite Connectivity & Ground Systems", "Earth Observation & Space Intelligence"];
function syncCategories(values) {
  for (const category of values) if (!categories.includes(category)) categories.push(category);
  const picker = $("form").elements.namedItem("category");
  for (const category of categories) {
    if (Array.from(picker.options).some(o => o.value === category)) continue;
    picker.add(new Option(category, category));
  }
}
syncCategories(seed.map(c => c.category));
// ISO 3166-1 alpha-2 country and territory codes.
const countryCodes = [
  "AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI",
  "BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN",
  "CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK",
  "FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM",
  "HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN",
  "KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK",
  "ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP",
  "NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW",
  "SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF",
  "TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI",
  "VN VU WF WS YE YT ZA ZM ZW",
].join(" ").split(" ");
const countries = countryCodes.map(code => ({code, name:names.of(code)}))
  .sort((a,b) => a.name.localeCompare(b.name, "en"));
const normalizeCountry = value => String(value || "").normalize("NFD")
  .replace(/\p{Diacritic}/gu, "").trim().toLowerCase();
const countryLookup = new Map(countries.flatMap(({code,name}) => [
  [code.toLowerCase(),code], [normalizeCountry(name),code]
]));
const countryCode = value => countryLookup.get(normalizeCountry(value)) || "";
for (const {code,name} of countries) {
  const option = document.createElement("option");
  option.value = name;
  option.label = code;
  $("countries").append(option);
}
let added = [];
try {
  const saved = JSON.parse(localStorage.getItem(storageKey) || "[]");
  if (Array.isArray(saved)) {
    added = saved.filter(item => item && typeof item.name === "string" && typeof item.id === "string")
      .map(item => item.category === "Other Defense Tech"
        ? {...item, category:inferCategory(item.summary || "")} : item);
  }
} catch {}
const companies = () => [...seed, ...added.filter(c => !seed.some(s => s.id === c.id))];
const html = value => String(value ?? "").replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
function safeUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password ? url.href : "";
  }
  catch { return ""; }
}
function flag(code) {
  if (!/^[A-Z]{2}$/.test(code || "")) return "";
  return String.fromCodePoint(...[...code].map(c => 127397 + c.charCodeAt(0)));
}
function place(code, label) {
  return code ? `<span class="flag" aria-hidden="true">${flag(code)}</span> ${html(label || names.of(code))}` : html(label);
}
let companySearch = {originCodes: [], categoryNames: [], words: [], originOnly: false, organizationType: ""};

const shortcutCountries = ["IL","UA","TW","DE","US","AE"];
const shortcutCategories = [
 ["Drones","payload-drone","Drones"],["Counter-Drones","🛡️","Counter-drones"],["Ground Robotics","🤖","Robotics"],["Maritime Unmanned Systems","🚤","Maritime"],["Airspace Management","🗺️","Airspace"],["Navigation & Communications","📡","Comms"],["Command & Control","🖥️","C2"],["Weapons & Fire Control","🎯","Fire control"],["Satellite Platforms & Payloads","🛰️","Satellites"],["Launch & Space Logistics","🚀","Launch"],["Satellite Connectivity & Ground Systems","📶","Satcom"],["Earth Observation & Space Intelligence","🌍","Earth observation"],["Industrial Suppliers","🏭","Industrial"],["UAS Cybersecurity","🔐","Cybersecurity"]
];
function renderShortcuts(origins) {
  $("origin-shortcuts").innerHTML = shortcutCountries.filter(code=>origins.includes(code)).map(code=>`<button type="button" data-origin-shortcut="${html(code)}" aria-label="${html(names.of(code))}" title="${html(names.of(code))}" aria-pressed="false"><span class="shortcut-emoji" aria-hidden="true">${flag(code)}</span></button>`).join("");
  $("category-shortcuts").innerHTML = shortcutCategories.filter(([category])=>categories.includes(category)).map(([category,icon,label])=>`<button type="button" data-category-shortcut="${html(category)}" aria-label="${html(category)}" title="${html(category)}" aria-pressed="false">${icon === "payload-drone" ? `<span class="shortcut-drone-logo" aria-hidden="true"><img src="${html(document.querySelector(".mast .brand img").src)}" alt=""></span>` : `<span class="shortcut-emoji" aria-hidden="true">${icon}</span>`}<span aria-hidden="true">${html(label)}</span></button>`).join("");
}
function syncShortcutStates() {
  for (const [row,attr,filter,container] of [["origin-shortcuts","data-origin-shortcut","data-origin-filter","origin-options"],["category-shortcuts","data-category-shortcut","data-category-filter","category-options"]]) {
    const checked = new Set([...$(container).querySelectorAll("["+filter+"]:checked")].map(input=>input.value));
    for (const button of $(row).querySelectorAll("["+attr+"]")) button.setAttribute("aria-pressed",String(checked.has(button.getAttribute(attr))));
  }
}
const organizationTypes = ["Commercial company","Government","Military","Investment organization","Financial institution","Research organization","Industry organization","Nonprofit","International organization","Unclassified"];
function organizationType(c) {
  if (organizationTypes.includes(c.organizationType)) return c.organizationType;
  const ownership = c.ownership || "";
  if (/government defense technology development center/i.test(ownership)) return "Research organization";
  if (/government agency|government ministry|government department/i.test(ownership)) return "Government";
  if (/military branch|military command|military unit/i.test(ownership)) return "Military";
  if (["Venture Capital","Corporate Venture Capital","Public Investment Institutions"].includes(c.category)) return "Investment organization";
  if (c.category === "Research Institutions") return "Research organization";
  if (c.category === "Industry Associations") return "Industry organization";
  if (/^(?:Private(?: company| subsidiary)?|Public(?:ly listed)?(?: company)?)(?:$|[ ·]|ly)/i.test(ownership) && !/unverified|not verified|pending review/i.test(ownership)) return "Commercial company";
  return "Unclassified";
}
function organizationStage(c) {
  if (typeof c.businessStage === "string" && c.businessStage.trim()) return c.businessStage;
  return /\bstartup\b/i.test(c.ownership || "") ? "Startup" : "";
}
function commercialFields(c) { return ["Commercial company","Unclassified"].includes(organizationType(c)); }
function organizationNameKey(name) { return String(name || "").trim().toLocaleLowerCase("en"); }
function relationshipIndex(group) {
  const byName=new Map();
  for(const org of group) {
    const key=organizationNameKey(org.name);
    if(!byName.has(key)) byName.set(key,[]);
    byName.get(key).push(org);
  }
  const edges=[];
  for(const org of group) for(const [field,type] of [["customers","customer"],["investors","investor"]]) {
    for(const raw of org[field] || []) {
      const exact=byName.get(organizationNameKey(raw)) || [];
      // Explicitly reviewed legacy reference: preserve the source qualification in the label.
      const reviewedId = org.id === "rimon-agencies" && field === "customers" && raw === "BlueBird Aero Systems (announced delivery, Nov 2026)" ? "bluebird-aero" : "";
      const candidates=reviewedId ? group.filter(item=>item.id===reviewedId) : exact;
      const target=candidates.length===1 && candidates[0].id!==org.id ? candidates[0] : null;
      edges.push({type,source:org,target,raw});
    }
  }
  return edges;
}
function renderOrganizationRelationships(c,group) {
  const edges=relationshipIndex(group);
  const list=(entries)=>entries.length ? '<ol class="stat-list">'+entries.map(([label,org])=>'<li>'+(org?'<a class="relationship-link" href="#'+encodeURIComponent(org.id)+'">'+html(label)+'</a>':html(label)+' <span class="small">(profile not linked)</span>')+'</li>').join("")+'</ol>' : "None documented";
  const outgoing=type=>edges.filter(e=>e.type===type&&e.source.id===c.id).map(e=>[e.raw,e.target]);
  const incoming=type=>{const found=new Map();for(const e of edges.filter(e=>e.type===type&&e.target?.id===c.id))found.set(e.source.id,[e.source.name,e.source]);return [...found.values()]};
  const customers=outgoing("customer"),investors=outgoing("investor"),vendors=incoming("customer"),investees=incoming("investor");
  const fields=[];
  if(commercialFields(c)||customers.length) fields.push(stat("Documented customers / users",list(customers)));
  if(commercialFields(c)||investors.length) fields.push(stat("Named investors",list(investors)));
  fields.push(stat("Documented vendors / suppliers",list(vendors)));
  if(organizationType(c)==="Investment organization"||organizationType(c)==="Financial institution"||investees.length) fields.push(stat("Investees / portfolio companies",list(investees)));
  return '<section aria-label="Organization relationships"><h2 class="section-label">Commercial &amp; investment relationships</h2><div class="detail-grid">'+fields.join("")+'</div><p class="small">Based on documented registry references. Reverse links use unique exact-name matches or explicitly reviewed mappings; unmatched references are marked as not linked. Missing entries do not imply no relationships.</p></section>';
}
function renderCompanyFilters() {
  const currentOrigins = [...$("origin-options").querySelectorAll("[data-origin-filter]:checked")].map(input => input.value);
  const currentCategories = [...$("category-options").querySelectorAll("[data-category-filter]:checked")].map(input => input.value);
  const selectedOrigins = new Set(currentOrigins.length ? currentOrigins : companySearch.originCodes);
  const selectedCategories = new Set(currentCategories.length ? currentCategories : companySearch.categoryNames);
  const origins = [...new Set([...shortcutCountries, ...companies().flatMap(company => [company.country, ...(company.offices || []).map(o => o[1])])].filter(code => countryCodes.includes(code)))]
    .sort((a,b) => names.of(a).localeCompare(names.of(b)));
  $("origin-options").innerHTML = origins.map(code => {
    const label = names.of(code);
    return `<label class="filter-option"><input type="checkbox" data-origin-filter value="${html(code)}" ${selectedOrigins.has(code) ? "checked" : ""}><span>${flag(code)} ${html(label)}</span></label>`;
  }).join("");
  $("category-options").innerHTML = categories.map(category =>
    `<label class="filter-option"><input type="checkbox" data-category-filter value="${html(category)}" ${selectedCategories.has(category) ? "checked" : ""}><span>${html(category)}</span></label>`
  ).join("");
  renderShortcuts(origins);
  updateFilterSummaries();
  filterOriginOptions();
}
function updateFilterSummaries() {
  const originCount = $("origin-options").querySelectorAll("[data-origin-filter]:checked").length;
  const categoryCount = $("category-options").querySelectorAll("[data-category-filter]:checked").length;
  $("origin-summary").textContent = "Country · " + (originCount ? originCount + " selected" : "All");
  $("category-summary").textContent = "Categories · " + (categoryCount ? categoryCount + " selected" : "All");
  syncShortcutStates();
}
function filterOriginOptions() {
  const query = normalizeCountry($("origin-search").value);
  for (const option of $("origin-options").querySelectorAll(".filter-option")) {
    option.hidden = query && !normalizeCountry(option.textContent).includes(query);
  }
}
function matches(company) {
  const haystack = [company.name, company.origin, company.summary, company.country && names.of(company.country), ...(company.offices || []).map(o => o[2]), ...productsFor(company).flatMap(product => [product.name, product.description, product.category])].join(" ").toLowerCase();
  return (!companySearch.originCodes.length || companySearch.originCodes.includes(company.country) || (!companySearch.originOnly && (company.offices || []).some(o => companySearch.originCodes.includes(o[1])))) &&
    (!companySearch.categoryNames.length || companySearch.categoryNames.includes(company.category)) &&
    (!companySearch.organizationType || organizationType(company) === companySearch.organizationType) &&
    companySearch.words.every(word => haystack.includes(word));
}
renderCompanyFilters();
document.addEventListener("change", event => {
  if (event.target.matches("[data-origin-filter], [data-category-filter]")) updateFilterSummaries();
});
$("origin-search").addEventListener("input", filterOriginOptions);
for (const [row,attr,filter,container] of [["origin-shortcuts","data-origin-shortcut","data-origin-filter","origin-options"],["category-shortcuts","data-category-shortcut","data-category-filter","category-options"]]) {
  $(row).addEventListener("click",event=>{
    const button=event.target.closest("["+attr+"]");
    if (!button) return;
    const input=[...$(container).querySelectorAll("["+filter+"]")].find(i=>i.value===button.getAttribute(attr));
    if (!input) return;
    input.checked=!input.checked;
    updateFilterSummaries();
    $("company-search").dispatchEvent(new Event("submit",{bubbles:true,cancelable:true}));
  });
}
function sortValue(company, key) {
  if (key === "usd" || key === "eur") {
    const amounts = [...(company.funding || "").matchAll(/(US\$|€)\s*(\d+(?:\.\d+)?)\s*([MB])\b/gi)]
      .filter(match => match[1] === (key === "usd" ? "US$" : "€"));
    return amounts.length ? amounts.reduce((total,match) =>
      total + Number(match[2]) * (match[3].toUpperCase() === "B" ? 1e9 : 1e6), 0) : null;
  }
  if (key === "employees") {
    const reported = company.employees || "";
    const count = !/current count unverified/i.test(reported) && reported.match(/^(?:About )?([\d,]+)/i);
    return count ? Number(count[1].replaceAll(",", "")) : null;
  }
  return company[key]?.length || null;
}

function directoryMetric(c, sort) {
  if (sort === "employees") return '<span class="sort-metric"><strong>Reported employees:</strong> ' + html(c.employees || "No verified public figure") + '</span>';
  if (sort === "usd" || sort === "eur") {
    const value = sortValue(c,sort);
    const currency = sort.toUpperCase();
    const amount = value === null ? "No sortable amount reported in " + currency : new Intl.NumberFormat("en",{style:"currency",currency,notation:"compact",maximumFractionDigits:2}).format(value);
    return '<span class="sort-metric"><strong>Reported funding* (' + currency + '):</strong> ' + html(amount) + (c.funding ? '<small>' + html(c.funding) + '</small>' : '') + '</span>';
  }
  if (["investors","founders","customers"].includes(sort)) {
    const label = {investors:"Named investors",founders:"Named founders",customers:"Documented customers / users"}[sort];
    const count = sortValue(c,sort);
    return '<span class="sort-metric"><strong>' + label + ':</strong> ' + html(count === null ? "None documented" : count) + '</span>';
  }
  if (sort === "added-earliest" || sort === "added-latest") {
    return '<span class="sort-metric"><strong>Date added:</strong> ' + html(c.dateAdded ? c.dateAdded.slice(0,10) : "Not recorded") + '</span>';
  }
  return "";
}

function cardMark(company) {
  const logo=safeUrl(company.logo);
  return `<span class="card-mark" aria-hidden="true"><span class="arrow">↗</span>${logo ? `<img src="${html(logo)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">` : ""}</span>`;
}
function initializeCardLogos() {
  for (const img of $("cards").querySelectorAll(".card-mark img")) {
    const update=()=>img.parentElement?.classList.toggle("logo-ready",img.complete&&img.naturalWidth>0);
    img.addEventListener("load",update,{once:true});
    img.addEventListener("error",update,{once:true});
    update();
  }
}
function renderDirectory() {
  const results = companies().filter(matches);
  const selectedSort = $("company-sort").value;
  $("funding-currency-control").hidden = selectedSort !== "funding";
  $("funding-methodology").hidden = selectedSort !== "funding";
  const sort = selectedSort === "funding" ? $("funding-currency").value : selectedSort;
  const note = $("sort-note");
  note.hidden = !sort || sort === "name";
  if (sort === "added-earliest" || sort === "added-latest") {
    // Historical registry entries do not have creation timestamps. Preserve registry sequence as an explicit proxy.
    if (sort === "added-latest") results.reverse();
    note.textContent = "Approximate addition order based on registry sequence; historical addition dates are not recorded.";
  } else if (sort === "name") results.sort((a,b) => a.name.localeCompare(b.name));
  else if (sort) {
    results.sort((a,b) => (sortValue(b,sort) ?? -1) - (sortValue(a,sort) ?? -1) || a.name.localeCompare(b.name));
    note.textContent = sort === "employees" ? "Highest first, using the lower bound of headcount ranges. Unknowns appear last."
      : sort === "usd" || sort === "eur" ? "Provisional ranking by reported original-currency amounts; not normalized cumulative funding. See methodology below. Unknowns appear last."
      : sort === "customers" ? "Highest first by documented customer/user entries only. This measures documented relationships, not total customers or commercial scale. Missing entries are not zero customers." : "Highest first, counting named entries documented in each profile. Missing entries are not zero."
  }
  $("count").textContent = `${results.length} of ${companies().length} companies`;
  $("cards").innerHTML = results.length ? results.map(c => `
    <button class="card" type="button" data-company="${html(c.id)}">
      <span class="card-top"><span class="card-name">${html(c.name)}</span>${cardMark(c)}</span>
      <span class="tagrow"><span class="tag accent">${place(c.country, c.country ? "" : "Origin unverified")}</span><span class="tag">${html(c.category || "Category unverified")}</span><span class="tag">${html(organizationType(c))}</span>${organizationStage(c)?`<span class="tag">${html(organizationStage(c))}</span>`:""}</span>
      ${directoryMetric(c,sort)}
      <span class="summary">${html(c.summary || "Description unavailable")}</span>
    </button>`).join("") : '<div class="empty">No companies match those filters.</div>';
  initializeCardLogos();
}
const unknown = "No verified public figure";
const statList = items => Array.isArray(items) && items.length
  ? `<ol class="stat-list">${items.map(item => `<li>${html(item)}</li>`).join("")}</ol>`
  : "No named entries verified";
const external = (url, label) => `<a href="${html(safeUrl(url))}" target="_blank" rel="noopener noreferrer">${html(label)} ↗</a>`;
function mappableOffices(companies) {
  return companies.flatMap(company => (company.offices || [])
    .filter(([,code,city]) => code && city && city !== names.of(code))
    .map(office => ({company,office})));
}
function mapPanel(companies) {
  const offices = mappableOffices(companies);
  if (!offices.length) return '<div class="tile small">Office locale obscured. A city-level office location could not be verified.</div>';
  const home = offices.findIndex(({company,office}) => company.id === companies[0].id && office[1] === company.country);
  return `<details id="location-map"><summary>Open Location Map</summary>
    <div class="map-controls">
    <label>Office location<select id="map-office" class="control">${offices.map(({company,office:[role,code,city]}, i) => `<option value="${i}" ${i === Math.max(0,home) ? "selected" : ""}>${flag(code)} ${companies.length > 1 ? html(company.name) + " · " : ""}${html(role)} · ${html(city)}</option>`).join("")}</select></label>
    <p class="small map-label" id="map-label"></p>
    <iframe id="map-frame" class="map-frame" title="Company office location map" loading="lazy" sandbox="allow-scripts allow-same-origin" referrerpolicy="no-referrer"></iframe>
    <p class="small map-label"><a id="map-link" target="_blank" rel="noopener noreferrer">Open in Google Maps ↗</a></p>
    </div></details>`;
}
function activateMap(companies) {
  const panel = $("location-map");
  if (!panel) return;
  const offices = mappableOffices(companies);
  function loadMap() {
    if (!panel.open) return;
    const {office:[,,city,address]} = offices[Number($("map-office").value)];
    const location = [address,city].filter(Boolean).join(", ");
    const query = encodeURIComponent(location);
    $("map-label").textContent = address ? `Public office address: ${location}` : `Office locale obscured. Pin shows ${city} at city level.`;
    const src = `https://maps.google.com/maps?q=${query}&z=${address ? 16 : 11}&output=embed`;
    if ($("map-frame").getAttribute("src") !== src) $("map-frame").src = src;
    $("map-link").href = `https://www.google.com/maps/search/?api=1&query=${query}`;
  }
  panel.addEventListener("toggle",loadMap);
  $("map-office").addEventListener("change",loadMap);
}
const stat = (label, value) => `<div class="tile"><dt>${html(label)}</dt><dd>${value}</dd></div>`;
function renderInvestmentHistory(c) {
  const rounds = investmentRounds.filter(r => r.investeeId === c.id || r.investors.some(i => i.companyId === c.id)).sort((a,b) => b.date.localeCompare(a.date));
  if (!rounds.length) return "";
  const link = id => { const company = companies().find(x => x.id === id); return company ? '<a href="#'+encodeURIComponent(id)+'">'+html(company.name)+'</a>' : html(id); };
  return '<section aria-label="Investment history"><h2 class="section-label">Investment History</h2>'+rounds.map(r => '<div class="tile"><strong>'+link(r.investeeId)+'</strong> · '+html(r.roundType)+' · '+html(r.date)+'<p>'+html(r.amount === null ? "Amount undisclosed" : r.currency+" "+r.amount.toLocaleString())+' · '+html(r.status)+'</p><p>'+r.investors.map(i => link(i.companyId)+" ("+html(i.role)+")").join(", ")+'</p>'+r.sources.filter(s=>safeUrl(s[1])).map(s=>'<a href="'+html(safeUrl(s[1]))+'" target="_blank" rel="noopener noreferrer">'+html(s[0])+'</a>').join(" · ")+'</div>').join("")+'</section>';
}
function renderProfile(c) {
  const site = safeUrl(c.website);
  const initials = c.name.split(/[\s-]+/).slice(0,2).map(part => part[0]).join("").toUpperCase();
  const sources = (c.sources || []).filter(s => safeUrl(s[1]));
  const logo = safeUrl(c.logo);
  const originFlag = flag(c.country);
  const originLabel = `Origin · ${c.origin || (c.country ? names.of(c.country) : "Unverified")}`;
  const group = companies();
  const parent = c.parentCompanyId ? group.find(item => item.id === c.parentCompanyId) : null;
  const subsidiaries = group.filter(item => item.parentCompanyId === c.id).sort((a,b) => a.name.localeCompare(b.name));
  const companyLink = item => `<a href="#${encodeURIComponent(item.id)}">${html(item.name)}</a>`;
  const isCommercial= commercialFields(c);
  const relationshipPanel = `
    <section aria-label="Corporate relationships">
      <h2 class="section-label">${isCommercial ? "Corporate Relationships" : "Organizational Relationships"}</h2>
      <div class="detail-grid">
        ${stat(isCommercial ? "Parent Company" : "Parent Authority / Institution", parent ? companyLink(parent) : "No parent verified")}
        ${stat(isCommercial ? "Subsidiaries / Operating Companies" : "Subordinate Organizations", subsidiaries.length ? subsidiaries.map(companyLink).join("<br>") : "None documented")}
      </div>
      ${c.id === "ondas-autonomous-systems" ? '<p class="small">Operating group, not necessarily the immediate legal owner of every company. See Ondas SEC filings.</p>' : ""}
    </section>`;
  $("profile").innerHTML = `
  <button class="back" type="button">← Directory</button>
  <article class="profile-card">
    <div class="identity">
      <span class="monogram" aria-hidden="true">${logo ? `<img src="${html(logo)}" alt="">` : html(initials)}</span>
      <div>
        <div class="profile-title">
          <h1 tabindex="-1">${html(c.name)}</h1>
          ${site ? `<a class="website-link" href="${html(site)}" target="_blank" rel="noopener noreferrer" aria-label="${html(c.name)} website (opens externally)" title="Company website">↗</a>` : ""}
        </div>
        <div class="tagrow"><span class="tag accent">${html(c.category || "Category unverified")}</span><span class="tag">${html(organizationType(c))}</span>${organizationStage(c)?`<span class="tag">${html(organizationStage(c))}</span>`:""}<span class="tag">${html(c.ownership || "Ownership unverified")}</span></div>
      </div>
      ${originFlag ? `<span class="flag origin-flag" role="img" aria-label="${html(originLabel)}" title="${html(originLabel)}">${originFlag}</span>` : ""}
    </div>
    <p class="overview">${html(c.summary || "Description unavailable")}</p>
    <section aria-label="Locations"><h2 class="section-label">Location</h2>
      <ul class="tagrow office-tags">
        ${c.offices?.length ? c.offices.map(([role, code, label]) => `
          <li class="tag office-tag">
            <strong>${code === c.country ? html(label) : place(code, label)}</strong>
            <span class="office-role">${html(role)}</span>
          </li>
        `).join("") : '<li class="tag office-tag">Headquarters unverified</li>'}
      </ul>${mapPanel([c])}</section>
    ${relationshipPanel}
    ${renderOrganizationRelationships(c,group)}
    ${renderInvestmentHistory(c)}
    <section aria-label="Products and services" ${!isCommercial && !productsFor(c).length ? "hidden" : ""}>
      <div class="product-actions"><h2 class="section-label">Products &amp; Services</h2>
        <button type="button" data-add-product="${html(c.id)}">+ Add Offering</button>
      </div>
      <div class="product-tools profile-product-tools">
        <label><span class="sr">Search this company's offerings</span><input id="company-product-search" class="control" type="search" placeholder="Search this company's offerings"></label>
        <label><span class="sr">Filter offerings by category</span><select id="company-product-category" class="control"><option value="">All offering categories</option></select></label>
      </div>
      <div class="stack" id="company-product-cards"></div>
      <div class="product-actions">
        <a href="#products/${html(c.id)}">Browse in product catalog</a>
        <button type="button" data-compare-products>Compare products</button>
      </div>
      <p id="profile-product-status" class="small" role="status"></p>
    </section>
    <section aria-label="Company statistics"><h2 class="section-label">${isCommercial ? "Company Stats" : "Organization Stats"}</h2><dl class="detail-grid company-stats">
      ${isCommercial ? stat("Money Raised", html(c.funding || unknown)) : ""}
      ${stat(isCommercial ? "Employees" : "Personnel", html(c.employees || unknown))}
      ${isCommercial ? stat("Founders", statList(c.founders)) : ""}
    </dl></section>
    <details><summary>Sources &amp; Coverage</summary><p>${html(c.coverage || "Added by you")}</p>
      ${sources.length ? `<ul>${sources.map(([label, url]) => `<li><a href="${html(safeUrl(url))}" target="_blank" rel="noopener noreferrer">${html(label)} ↗</a></li>`).join("")}</ul>` : ""}
    </details>
    <button class="primary compare-trigger" type="button">COMPARE</button>
  </article>`;
  const updateProducts = () => renderCompanyProducts(c);
  $("company-product-search").addEventListener("input",updateProducts);
  $("company-product-category").addEventListener("change",updateProducts);
  renderCompanyProducts(c);
  activateMap([c]);
  const img = $("profile").querySelector("img");
  if (img) img.addEventListener("error", () => { img.parentElement.textContent = initials; }, {once:true});
}
const dfPair = ["d-fend","parazero"];
const productComparison = [
  ["Product","EnforceAir PLUS","TillOnAIR (DefendAir family)"],
  ["Buyer need","Detect, track and mitigate unauthorized drones at protected sites","Detect, track and mitigate unauthorized drones at protected sites"],
  ["Detection","RF sensing and integrated radar","Proprietary detection and target tracking"],
  ["Mitigation","RF cyber takeover on supported drones, with optional jamming","Reusable interceptor drones with net capture"],
  ["Proof to request","Supported drone models and a site-specific controlled landing demonstration","Site-specific evidence of successful net interception and recovery"]
];
function renderComparison(left,right) {
  const options = selected => companies().map(c => `<option value="${html(c.id)}" ${c.id === selected ? "selected" : ""}>${html(c.name)}</option>`).join("");
  const curated = [left.id,right.id].every(id => dfPair.includes(id));
  const base = [
    ["Origin",left.origin && `${flag(left.country)} ${left.origin}`,right.origin && `${flag(right.country)} ${right.origin}`],
    ["Ownership",left.ownership,right.ownership],
    ["Office locations",left.offices?.map(o => `${flag(o[1])} ${o[0]}: ${o[2]}`).join(" · "),right.offices?.map(o => `${flag(o[1])} ${o[0]}: ${o[2]}`).join(" · ")]
  ];
  const products = curated ? productComparison.map(([label,a,b]) => left.id === dfPair[0] ? [label,a,b] : [label,b,a])
    : [["What it builds",left.summary,right.summary],["Products",productsFor(left).map(p=>p.name).join(", "),productsFor(right).map(p=>p.name).join(", ")]];
  $("comparison").innerHTML = `
  <button class="back" type="button" data-back="${html(left.id)}">← ${html(left.name)}</button>
  <article class="profile-card"><div class="eyebrow">Company Comparison</div><h1 tabindex="-1">Compare Companies</h1>
    <div class="detail-grid">
      <label>First company<select class="control" id="compare-left">${options(left.id)}</select></label>
      <label>Second company<select class="control" id="compare-right">${options(right.id)}</select></label>
    </div>
    ${curated ? '<p>Both products compete for the same detect-to-mitigate counter-drone use case. Their mitigation methods differ. This comparison uses published specifications.</p>' : ''}
    <table class="compare-table"><caption class="sr">Side-by-side company comparison</caption><thead><tr><th scope="col">Field</th><th scope="col"><a href="#${html(left.id)}">${html(left.name)}</a></th><th scope="col"><a href="#${html(right.id)}">${html(right.name)}</a></th></tr></thead>
    <tbody>${[...products,...base,["Money raised",left.funding,right.funding],["Employees",left.employees,right.employees],["Known investors",left.investors?.join(" · "),right.investors?.join(" · ")],["Founders",left.founders?.join(" · "),right.founders?.join(" · ")],["Named customers / users",left.customers?.join(" · "),right.customers?.join(" · ")]].map(([label,a,b])=>`<tr><th scope="row">${html(label)}</th><td>${html(a || "Unverified")}</td><td>${html(b || "Unverified")}</td></tr>`).join("")}</tbody></table>
    ${curated ? `<div class="small">${external("https://d-fendsolutions.com/enforceair/","EnforceAir specifications")} · ${external("https://parazero.com/2026/10/26/parazero-launches-tillonair-an-autonomous-detect-to-defeat-c-uas-system-with-reusable-interceptors/","TillOnAIR launch")} · ${external("https://www.sec.gov/Archives/edgar/data/1916241/000121390026034376/ea0282637-20f_parazero.htm","ParaZero SEC filing")}</div>` : ""}
    <section aria-label="Comparison location map"><h2 class="section-label">Location Map</h2>${mapPanel([left,right])}</section>
  </article>`;
  activateMap([left,right]);
}
let activeId = "";
function route() {
  const [first,second,third] = location.hash.slice(1).split("/");
  const allProducts = companies().flatMap(productsFor);
  let requestedProductId = "";
  if (first === "product" && second) {
    try { requestedProductId = decodeURIComponent(second); } catch {}
  }
  const product = requestedProductId ? allProducts.find(item => item.id === requestedProductId) : null;
  const left = first === "compare" && companies().find(c => c.id === second);
  const right = first === "compare" && companies().find(c => c.id === third);
  const comparing = Boolean(left && right && left.id !== right.id);
  const next = companies().find(c => c.id === first);
  const browsingProducts = first === "products";
  const comparingProducts = first === "compare-products";
  $("nav-companies").toggleAttribute("aria-current", !browsingProducts && !comparingProducts && !product);
  $("nav-products").toggleAttribute("aria-current", browsingProducts || comparingProducts || Boolean(product));
  $("product-catalog").hidden = !browsingProducts;
  $("product-profile").hidden = !product;
  $("product-comparison").hidden = !comparingProducts;
  $("directory").hidden = Boolean(next || comparing || browsingProducts || comparingProducts || product);
  $("profile").hidden = !next;
  $("comparison").hidden = !comparing;
  if (!next) $("profile").innerHTML = "";
  if (!product) $("product-profile").innerHTML = "";
  if (!comparing) $("comparison").innerHTML = "";
  if (browsingProducts || comparingProducts) {
    if (browsingProducts) {
      renderProductCompanies(second);
      renderProducts();
    } else {
      renderProductComparison();
    }
    $(browsingProducts ? "product-catalog" : "product-comparison").querySelector("h1").focus();
    window.scrollTo(0,0);
    return;
  }
  if (product) {
    renderProductProfile(product);
    $("product-profile").querySelector("h1").focus();
    activeId = "";
    window.scrollTo(0,0);
    return;
  }
  if (comparing) {
    renderComparison(left,right);
    $("comparison").querySelector("h1").focus();
    window.scrollTo(0,0);
    return;
  }
  if (next) {
    renderProfile(next);
    $("profile").querySelector("h1").focus();
    window.scrollTo(0,0);
  } else if (activeId) {
    [...$("cards").querySelectorAll("[data-company]")].find(el => el.dataset.company === activeId)?.focus();
  }
  activeId = next?.id || "";
}
$("cards").addEventListener("click", event => {
  const button = event.target.closest("[data-company]");
  if (button) location.hash = button.dataset.company;
});
$("profile").addEventListener("click", event => {
  if (event.target.closest(".back")) location.hash = "";
  if (event.target.closest(".compare-trigger") && activeId) location.hash = `compare/${activeId}/${activeId === "d-fend" ? "parazero" : "d-fend"}`;
});
$("comparison").addEventListener("click",event => {
  const back = event.target.closest("[data-back]");
  if (back) location.hash = back.dataset.back;
});
$("comparison").addEventListener("change", event => {
  if (!event.target.matches("#compare-left, #compare-right")) return;
  const left = $("compare-left").value;
  const right = $("compare-right").value;
  if (left !== right) location.hash = `compare/${left}/${right}`;
  else event.target.value = location.hash.slice(1).split("/")[event.target.id === "compare-left" ? 1 : 2];
});
$("company-search").addEventListener("submit", event => {
  event.preventDefault();
  companySearch = {
    originOnly: $("origin-only").checked,
    organizationType: $("organization-type").value,
    originCodes: [...$("origin-options").querySelectorAll("[data-origin-filter]:checked")].map(input => input.value),
    categoryNames: [...$("category-options").querySelectorAll("[data-category-filter]:checked")].map(input => input.value),
    words: $("search").value.trim().toLowerCase().split(/\s+/).filter(Boolean)
  };
  renderDirectory();
});
$("organization-type").addEventListener("change",()=> $("company-search").dispatchEvent(new Event("submit",{bubbles:true,cancelable:true})));
$("origin-only").addEventListener("change",()=> $("company-search").dispatchEvent(new Event("submit",{bubbles:true,cancelable:true})));
$("company-sort").addEventListener("change",renderDirectory);
$("funding-currency").addEventListener("change",renderDirectory);
const importHint = "Review the suggested details before saving.";
let sharedText = "";
let sourceUrl = "";
let importRequest = 0;

function companyUrl(value) {
  const match = value.match(/https?:\/\/[^\s<>"']+/i)?.[0];
  const bareDomain = /^(?:[\w-]+\.)+[a-z]{2,}(?:[/:?#]\S*)?$/i.test(value);
  const url = safeUrl(match?.replace(/[),.;!?]+$/, "") || (bareDomain ? "https://" + value : ""));
  if (!url) return null;
  const parsed = new URL(url);
  return parsed.username || parsed.password || parsed.href.length > 2048 ? null : parsed;
}

function isLinkedIn(url) {
  return /(^|\.)(linkedin\.com|lnkd\.in)\.?$/i.test(url.hostname);
}

function titleFromSlug(slug) {
  try { slug = decodeURIComponent(slug); } catch {}
  return slug.replace(/[-_]+/g, " ").replace(/\b[a-z]/g, letter => letter.toUpperCase());
}

function inferCategory(summary) {
  if (/earth observation|satellite (?:imagery|imagery analytics)|satellite-based analytics/i.test(summary)) return "Earth Observation & Space Intelligence";
  if (/orbital launch|satellite launch|space logistics|in-space transportation/i.test(summary)) return "Launch & Space Logistics";
  if (/satellite connectivity|ground station|satellite broadband/i.test(summary)) return "Satellite Connectivity & Ground Systems";
  if (/satellite platform|spacecraft bus|onboard spacecraft|spacecraft payload/i.test(summary)) return "Satellite Platforms & Payloads";
  if (/counter[- ]?(?:drone|uas|uav)|\bc-uas\b|anti[- ]drone/i.test(summary)) return "Counter-Drones";
  if (/fire[- ]control|weapons systems/i.test(summary)) return "Weapons & Fire Control";
  if (/ground robot|(?:uncrewed|unmanned) ground vehicl|\bugvs?\b/i.test(summary)) return "Ground Robotics";
  if (/airspace management|air traffic management|unmanned traffic management/i.test(summary)) return "Airspace Management";
  if (/\b(?:gnss|satcom)\b|resilient navigation|drone communications/i.test(summary)) return "Navigation & Communications";
  if (/command[- ]and[- ]control|command & control/i.test(summary)) return "Command & Control";
  if (/\b(?:drones?|uavs?|uas|uncrewed aerial)\b/i.test(summary)) return "Drones";
  return "";
}

function linkedinDraft(url, text) {
  const slug = url.pathname.match(/^\/(?:company|school)\/([^/]+)/i)?.[1];
  const lines = text.split(/\r?\n/).map(line => line.trim())
    .filter(line => line && !/^https?:\/\//i.test(line));
  const title = lines.find(line => /\|\s*LinkedIn$/i.test(line))?.replace(/\s*\|\s*LinkedIn$/i, "");
  if (slug) {
    const summary = lines.find(line => line.length >= 32 && inferCategory(line) &&
      !/\|\s*LinkedIn$|^check out\b/i.test(line)) || "";
    return {name:title || titleFromSlug(slug), summary, category:inferCategory(summary)};
  }

  // A shared member profile can include a headline such as "Engineer at Example Co".
  const employer = lines.map(line => line.match(/\b(?:works at|at)\s+([^|\n]+?)(?:\s+\|.*)?$/i)?.[1]).find(Boolean);
  return {name:employer || ""};
}

function websiteDraft(markup) {
  // Template contents are inert. No page scripts or embedded content are loaded.
  const template = document.createElement("template");
  template.innerHTML = markup;
  const page = template.content;
  const meta = selector => page.querySelector(selector)?.getAttribute("content") || "";
  const entities = page.querySelectorAll('script[type="application/ld+json"]');
  const organizations = [];
  for (const entity of entities) {
    try {
      const roots = [JSON.parse(entity.textContent)].flat();
      for (const root of roots) {
        for (const item of [root, root?.publisher, root?.mainEntity, ...[root?.["@graph"]].flat()]) {
          if ([item?.["@type"]].flat().some(type => /(?:Organization|Corporation|LocalBusiness)$/i.test(type || ""))) {
            organizations.push(item);
          }
        }
      }
    } catch {}
  }
  const org = organizations.find(item => typeof item.name === "string") || {};
  const headline = meta('meta[property="og:title"]') || page.querySelector("title")?.textContent || "";
  const summary = (typeof org.description === "string" && org.description) ||
    meta('meta[name="description"]') || meta('meta[property="og:description"]');
  const address = org.foundingLocation?.address || org.foundingLocation;
  const country = address?.addressCountry?.name || address?.addressCountry;
  const code = countryCode(country);
  const city = address?.addressLocality || org.foundingLocation?.name;
  const year = typeof org.foundingDate === "string" ? org.foundingDate.match(/^\d{4}\b/)?.[0] : "";
  return {
    name:org.name || meta('meta[property="og:site_name"]') || headline.split(/\s*[|–—]\s*|\s+-\s+/)[0],
    summary, category:inferCategory(summary), country:code ? names.of(code) : "",
    origin:[city, year].filter(value => typeof value === "string" && value).join(" · ")
  };
}

async function readCompanyMetadata(url) {
  if (url.protocol !== "https:" || !isAndroidApp) return {};
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    const response = await fetch("/company-import?url=" + encodeURIComponent(url.href), {
      credentials:"omit", referrerPolicy:"no-referrer", signal:controller.signal,
      headers:{"X-Payload-Import":"1"}
    });
    if (response.ok) {
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let markup = "";
      while (markup.length < 512 * 1024) {
        const {done, value} = await reader.read();
        if (done) break;
        markup += decoder.decode(value, {stream:true});
      }
      reader.cancel().catch(() => {});
      return websiteDraft(markup);
    }
  } catch {}
  finally { clearTimeout(timer); }
  return {};
}

async function inferCompany() {
  const url = companyUrl($("import-url").value.trim());
  if (!url) {
    $("import-status").textContent = "Enter a company website or LinkedIn URL.";
    return;
  }
  url.hash = "";
  const linkedIn = isLinkedIn(url);
  if (linkedIn) url.search = "";
  const request = ++importRequest;
  $("infer").disabled = true;
  $("import-status").textContent = "Reading link…";
  const suggested = linkedIn ? linkedinDraft(url, sharedText) : await readCompanyMetadata(url);
  if (request !== importRequest || !$("editor").open) return;

  sourceUrl = url.href;
  const hasMetadata = Boolean(suggested.name || suggested.summary);
  if (!linkedIn) {
    suggested.website = url.href;
    suggested.name ||= titleFromSlug(url.hostname.replace(/^www\./i, "").split(".")[0]);
  }
  const fields = $("form").elements;
  for (const [key, value] of Object.entries(suggested)) {
    const field = fields.namedItem(key);
    if (field && !field.value && typeof value === "string") {
      field.value = value.replace(/\s+/g, " ").trim().slice(0, field.maxLength > 0 ? field.maxLength : undefined);
    }
  }
  $("infer").disabled = false;
  $("import-status").textContent = hasMetadata ? importHint : linkedIn
    ? "Link attached. Enter the company name and any details you know."
    : "Website attached. Review the suggested name and fill in any details you know.";
}

function openCompanyImport(text = "") {
  const editor = $("editor");
  const wasOpen = editor.open;
  if (!wasOpen) {
    sourceUrl = "";
    sharedText = "";
    $("form").reset();
    $("form-message").textContent = "";
    $("import-status").textContent = importHint;
    editor.showModal();
  }
  if (!text) return;
  ++importRequest;
  sourceUrl = "";
  $("infer").disabled = false;
  sharedText = text;
  const url = companyUrl(text);
  $("import-url").value = url?.href || "";
  if (!url) $("import-status").textContent = "No web link was included in the share.";
  else if (wasOpen || !isLinkedIn(url)) $("import-status").textContent = "Shared link received. Select Infer Details to review it.";
  else inferCompany();
}

window.openCompanyImport = openCompanyImport;
$("infer").addEventListener("click",inferCompany);
$("import-url").addEventListener("input",() => {
  ++importRequest;
  sourceUrl = "";
  sharedText = "";
  $("infer").disabled = false;
  $("import-status").textContent = importHint;
});
$("import-url").addEventListener("keydown", event => {
  if (event.key === "Enter") {
    event.preventDefault();
    if (!$("infer").disabled) inferCompany();
  }
});
$("editor").addEventListener("close",() => {
  ++importRequest;
  sourceUrl = "";
  sharedText = "";
  $("infer").disabled = false;
});
$("cancel").addEventListener("click",() => $("editor").close());
$("form").addEventListener("submit",event => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(event.currentTarget));
  const name = data.name.trim();
  const summary = data.summary.trim();
  const website = safeUrl(data.website);
  const country = countryCode(data.country);
  if (data.country.trim() && !country) {
    $("form-message").textContent = "Choose a country from the suggestions or enter its two-letter code.";
    $("form").elements.namedItem("country").focus();
    return;
  }
  if (!name || (data.website && !website) || (!sourceUrl && (!summary || !website))) {
    $("form-message").textContent = sourceUrl ? "Enter a name and check the website URL." :
      "Enter a name, description, and valid website, or import details from a link.";
    return;
  }
  if (companies().some(c => c.name.toLowerCase() === name.toLowerCase() &&
      (!c.country || !country || c.country === country))) {
    $("form-message").textContent = "A company with that name and origin already exists.";
    return;
  }
  const id = "local-" + (globalThis.crypto?.randomUUID?.() || Date.now().toString(36));
  const origin = [country && names.of(country),data.origin.trim()].filter(Boolean).join(" · ");
  const entry = {id,name,country,ownership:data.ownership,category:data.category,origin,summary,website,dateAdded:new Date().toISOString()};
  if (sourceUrl) entry.sources = [[isLinkedIn(new URL(sourceUrl)) ? "LinkedIn source" : "Imported website", sourceUrl]];
  try { localStorage.setItem(storageKey, JSON.stringify([...added,entry])); }
  catch { $("form-message").textContent = "This browser blocked local storage. The entry could not be saved."; return; }
  added.push(entry);
  event.currentTarget.reset();
  $("form-message").textContent = "";
  $("editor").close();
  renderDirectory();
  location.hash = id;
});
const productCategories = [
  "Air Vehicles", "Counter-Drone Systems", "Ground & Maritime Vehicles", "Airspace & Fleet Management",
  "Navigation & Communications", "Command & Intelligence Software", "Fire Control & Payloads",
  "Spacecraft & Onboard Hardware", "Launch & Orbital Services", "Satellite Networks & Ground Services",
  "Earth Observation Data & Analytics", "Uncategorized"
];
const productKinds = ["Hardware", "Software", "Service"];
const productKey = "payload-offerings-v1";
const selectedProducts = new Set();
const maxProducts = 3;
let productCompanyId = "";
let localProducts = [];
try {
  const stored = JSON.parse(localStorage.getItem(productKey) || "[]");
  if (Array.isArray(stored)) {
    localProducts = stored.filter(p => p && typeof p.id === "string" && typeof p.companyId === "string"
      && typeof p.name === "string" && typeof p.description === "string"
      && productCategories.includes(p.category) && productKinds.includes(p.kind));
  }
} catch {}

for (const select of [$("product-category"), $("product-form").elements.namedItem("category")]) {
  for (const category of productCategories) select.add(new Option(category, category));
}

function productsFor(company) {
  const bundled = (company.products || []).map(([name,description,category,kind,url],i) => ({
    id:company.id + ":" + i, name, description, category:category || "Uncategorized",
    kind:kind || "", url
  }));
  return [...bundled, ...localProducts.filter(p => p.companyId === company.id)].map(p => ({...p, company}));
}

function productRoute(product) {
  return "#product/" + encodeURIComponent(product.id);
}
function productTile(product, showCompany) {
  const source = safeUrl(product.url);
  return `<article class="tile product-card">
    <strong><a class="product-link" href="${html(productRoute(product))}">${html(product.name)}</a></strong>
    ${showCompany ? `<div><a href="#${html(product.company.id)}">${html(product.company.name)}</a></div>` : ""}
    <div class="tagrow"><span class="tag accent">${html(product.category)}</span>
      ${product.kind ? `<span class="tag">${html(product.kind)}</span>` : ""}</div>
    <div class="small">${html(product.description || "Description unavailable")}</div>
    ${source ? `<div class="small">${external(source, "Product source")}</div>` : ""}
    <label class="product-select"><input type="checkbox" data-product-id="${html(product.id)}"
      aria-label="Compare ${html(product.name)}" ${selectedProducts.has(product.id) ? "checked" : ""}> Add to comparison</label>
  </article>`;
}

function renderScopedProducts(company, searchId, categoryId, cardsId, countId, excludeId = "") {
  const products = productsFor(company).filter(product => product.id !== excludeId);
  const categorySelect = $(categoryId);
  const previousCategory = categorySelect.value;
  const productCategoryList = [...new Set(products.map(product => product.category))].sort((a,b) => a.localeCompare(b));
  categorySelect.replaceChildren(new Option("All offering categories", ""));
  for (const category of productCategoryList) categorySelect.add(new Option(category, category));
  if (productCategoryList.includes(previousCategory)) categorySelect.value = previousCategory;
  const query = $(searchId).value.trim().toLowerCase();
  const category = categorySelect.value;
  const matches = products.filter(product => (!category || product.category === category)
    && [product.name,product.description,product.category,product.kind].join(" ").toLowerCase().includes(query));
  $(countId).textContent = matches.length + " of " + products.length + " offerings";
  $(cardsId).innerHTML = matches.length ? matches.map(product => productTile(product,false)).join("")
    : '<div class="tile small">No offerings match this search.</div>';
  updateProductButtons();
}
function renderCompanyProducts(company) {
  renderScopedProducts(company,"company-product-search","company-product-category",
    "company-product-cards","company-product-count");
}
function renderProductProfile(product) {
  const company = product.company;
  const source = safeUrl(product.url);
  const companyOrigin = company.country ? place(company.country, names.of(company.country)) : html(company.origin || "Origin unverified");
  $("product-profile").innerHTML = `
    <a class="back" href="#products">← Product catalog</a>
    <article class="profile-card">
      <div class="eyebrow">Product Profile</div>
      <h1 tabindex="-1">${html(product.name)}</h1>
      <div class="tagrow"><span class="tag accent">${html(product.category)}</span>${product.kind ? `<span class="tag">${html(product.kind)}</span>` : ""}</div>
      <p class="overview">${html(product.description || "Description unavailable")}</p>
      <section aria-label="Supplier">
        <h2 class="section-label">Supplier</h2>
        <dl class="detail-grid">
          <div class="tile"><dt>Company</dt><dd><a href="#${html(company.id)}">${html(company.name)}</a></dd></div>
          <div class="tile"><dt>Origin</dt><dd>${companyOrigin}</dd></div>
          <div class="tile"><dt>Company category</dt><dd>${html(company.category || "Unverified")}</dd></div>
          <div class="tile"><dt>Offering type</dt><dd>${html(product.kind || "Unverified")}</dd></div>
        </dl>
        ${source ? `<p class="small">${external(source,"Product source")}</p>` : ""}
      </section>
      <label class="product-select"><input type="checkbox" data-product-id="${html(product.id)}" aria-label="Compare ${html(product.name)}" ${selectedProducts.has(product.id) ? "checked" : ""}> Add to comparison</label>
      <p id="product-profile-status" class="small" role="status"></p>
      <section aria-label="Other offerings from this company">
        <h2 class="section-label">Other offerings from ${html(company.name)}</h2>
        <div class="product-tools profile-product-tools">
          <label><span class="sr">Search this supplier's other offerings</span><input id="related-product-search" class="control" type="search" placeholder="Search offerings"></label>
          <label><span class="sr">Filter supplier offerings by category</span><select id="related-product-category" class="control"><option value="">All offering categories</option></select></label>
        </div>
        <p id="related-product-count" class="count" role="status"></p>
        <div id="related-product-cards" class="stack"></div>
      </section>
    </article>`;
  const updateRelated = () => renderScopedProducts(company,"related-product-search","related-product-category",
    "related-product-cards","related-product-count",product.id);
  $("related-product-search").addEventListener("input",updateRelated);
  $("related-product-category").addEventListener("change",updateRelated);
  updateRelated();
}

function renderProductCompanies(companyId) {
  const select = $("product-company");
  select.length = 1;
  for (const company of companies().sort((a,b) => a.name.localeCompare(b.name))) {
    select.add(new Option(company.name,company.id));
  }
  select.value = [...select.options].some(option => option.value === companyId) ? companyId : "";
}

function renderProducts() {
  const products = companies().flatMap(productsFor);
  const query = $("product-search").value.trim().toLowerCase();
  const category = $("product-category").value;
  const company = $("product-company").value;
  const matches = products.filter(p => (!category || p.category === category) && (!company || p.company.id === company)
    && [p.name,p.description,p.company.name,p.kind,p.category].join(" ").toLowerCase().includes(query));
  $("product-count").textContent = matches.length + " of " + products.length + " offerings";
  $("product-cards").innerHTML = matches.length ? matches.map(p => productTile(p,true)).join("")
    : '<div class="empty">No offerings match those filters.</div>';
  updateProductButtons();
}

function updateProductButtons() {
  for (const button of document.querySelectorAll("[data-compare-products]")) {
    button.disabled = selectedProducts.size < 2;
    button.textContent = selectedProducts.size ? "Compare products (" + selectedProducts.size + ")" : "Compare products";
  }
}

function renderProductComparison() {
  const offerings = new Map(companies().flatMap(productsFor).map(p => [p.id,p]));
  const picks = [...selectedProducts].map(id => offerings.get(id)).filter(Boolean);
  const back = '<a href="#products" class="back">← Product catalog</a>';
  if (picks.length < 2) {
    $("product-comparison").innerHTML = back + '<div class="profile-card"><h1 tabindex="-1">Compare Products</h1><p>Select two or three offerings in the catalog or a company profile.</p></div>';
    return;
  }
  const rows = [
    ["Company", p => `<a href="#${html(p.company.id)}">${html(p.company.name)}</a>`],
    ["Product category", p => html(p.category)],
    ["Offering type", p => html(p.kind || "Unverified")],
    ["Description", p => html(p.description || "Unavailable")],
    ["Source", p => safeUrl(p.url) ? external(p.url,"Product source")
      : safeUrl(p.company.website) ? external(p.company.website,"Company site") : "Unavailable"]
  ];
  $("product-comparison").innerHTML = `${back}
    <article class="profile-card">
      <div class="eyebrow">Product Comparison</div><h1 tabindex="-1">Compare Products</h1>
      <div class="product-table-wrap" tabindex="0" role="region" aria-label="Side-by-side comparison">
        <table class="compare-table"><caption class="sr">Selected offerings</caption>
          <thead><tr><th scope="col">Field</th>${picks.map(p => `<th scope="col">${html(p.name)}</th>`).join("")}</tr></thead>
          <tbody>${rows.map(([label,value]) => `<tr><th scope="row">${label}</th>${picks.map(p => `<td>${value(p)}</td>`).join("")}</tr>`).join("")}</tbody>
        </table>
      </div>
      <button type="button" id="clear-products">Clear selection</button>
    </article>`;
}

document.addEventListener("change", event => {
  const input = event.target.closest("[data-product-id]");
  if (!input) return;
  const status = input.closest("#profile") ? $("profile-product-status")
    : input.closest("#product-profile") ? $("product-profile-status") : $("product-status");
  const id = input.dataset.productId;
  if (input.checked && selectedProducts.size >= maxProducts) {
    input.checked = false;
    status.textContent = "Select up to three offerings. Uncheck one to add another.";
    return;
  }
  if (input.checked) selectedProducts.add(id);
  else selectedProducts.delete(id);
  status.textContent = "";
  updateProductButtons();
});
document.addEventListener("click", event => {
  if (event.target.closest("[data-compare-products]")) location.hash = "compare-products";
  if (event.target.closest("#clear-products")) {
    selectedProducts.clear();
    location.hash = "products";
  }
  const add = event.target.closest("[data-add-product]");
  if (!add) return;
  const company = companies().find(c => c.id === add.dataset.addProduct);
  if (!company) return;
  productCompanyId = company.id;
  $("product-form").reset();
  $("product-editor-company").textContent = company.name + " · Saved on this device";
  $("product-form-status").textContent = "";
  $("product-editor").showModal();
});
$("product-search").addEventListener("input",renderProducts);
for (const id of ["product-category","product-company"]) $(id).addEventListener("change",renderProducts);
$("product-cancel").addEventListener("click",() => $("product-editor").close());
$("product-form").addEventListener("submit",event => {
  event.preventDefault();
  const data = new FormData(event.currentTarget);
  const company = companies().find(c => c.id === productCompanyId);
  const name = data.get("name").trim();
  const description = data.get("description").trim();
  const category = data.get("category");
  const kind = data.get("kind");
  const rawUrl = data.get("url").trim();
  const url = safeUrl(rawUrl);
  const status = $("product-form-status");
  if (!company || !name || !description || !productCategories.includes(category)
      || !productKinds.includes(kind) || (rawUrl && !url)) {
    status.textContent = "Check the offering name, category, description, and source link.";
    return;
  }
  if (productsFor(company).some(p => p.name.toLowerCase() === name.toLowerCase())) {
    status.textContent = "This company already has an offering with that name.";
    return;
  }
  const id = "offering-" + (globalThis.crypto?.randomUUID?.() || Date.now().toString(36));
  const next = [...localProducts,{id,companyId:company.id,name,description,category,kind,url}];
  try { localStorage.setItem(productKey,JSON.stringify(next)); }
  catch {
    status.textContent = "This browser blocked local storage. The offering could not be saved.";
    return;
  }
  localProducts = next;
  $("product-editor").close();
  renderCompanyProducts(company);
  renderDirectory();
});

window.setPayloadAccount = state => {
  $("account").hidden = false;
  const hideSignIn = !state.configured || state.busy || Boolean(state.name);
  $("account-email").hidden = hideSignIn;
  $("sign-in").hidden = hideSignIn;
  $("google-sign-in").hidden = hideSignIn;
  $("sign-out").hidden = !state.name;
  $("account-status").textContent = state.name ? "Signed in as " + state.name
    : state.message || (state.configured ? "Guest · Sign in or register" : "Guest · Account access requires setup");
};

window.addEventListener("hashchange",route);
renderDirectory();
route();

const directoryCacheKey = "payload-directory-cache-v1";
const directoryFeed = "https://raw.githubusercontent.com/gedalyahreback/thepayloadapp/main/directory.json";
let directoryRevision = 1, directoryChecked = "", directoryBusy = false;
function validDirectory(feed) {
  if (!feed || ![1,2].includes(feed.schemaVersion) || !Number.isSafeInteger(feed.revision) || feed.revision < 1 ||
      !Array.isArray(feed.companies) || !feed.companies.length || feed.companies.length > 20000) return false;
  const ids = new Set();
  const strings = a => Array.isArray(a) && a.every(v => typeof v === "string");
  const tuples = (a,min,max) => Array.isArray(a) && a.every(v => strings(v) && v.length >= min && v.length <= max);
  const validCompanies = feed.companies.every(c => {
    if (!c || typeof c.id !== "string" || !/^[a-zA-Z0-9_-]+$/.test(c.id) || ids.has(c.id) ||
        typeof c.name !== "string" || !c.name.trim() || (c.country !== "" && !countryCodes.includes(c.country)) ||
        typeof c.category !== "string" || !c.category.trim() ||
        !["origin","summary","ownership","website","coverage"].every(k => typeof c[k] === "string") ||
        !["funding","employees"].every(k => c[k] === null || typeof c[k] === "string") ||
        !["investors","founders","customers"].every(k => strings(c[k])) ||
        !tuples(c.offices,3,4) || !c.offices.every(o => o[1] === "" || countryCodes.includes(o[1])) || !tuples(c.products,4,5) || !tuples(c.sources,2,2)) return false;
    ids.add(c.id); return true;
  });
  if (!validCompanies) return false;
  if (feed.schemaVersion === 1 && feed.investmentRounds === undefined) return true;
  const roundIds = new Set();
  return Array.isArray(feed.investmentRounds) && feed.investmentRounds.every(r => {
    if (!r || typeof r.id !== "string" || roundIds.has(r.id) || !ids.has(r.investeeId) || !Array.isArray(r.investors) || !r.investors.length || !r.investors.every(i => i && ids.has(i.companyId) && typeof i.role === "string") || !["date","roundType","currency","status"].every(k => typeof r[k] === "string") || !(r.amount === null || Number.isFinite(r.amount) && r.amount >= 0) || !tuples(r.sources,2,2)) return false;
    roundIds.add(r.id); return true;
  });
}
function directoryStatus(message) {
  $("directory-sync-status").textContent = message + " · Revision " + directoryRevision +
    (directoryChecked ? " · Last checked " + new Date(directoryChecked).toLocaleString() : "");
}
function applyDirectory(feed) {
  seed = feed.companies;
  investmentRounds = feed.investmentRounds || [];
  syncCategories(seed.map(c => c.category));
  renderCompanyFilters();
  directoryRevision = feed.revision;
  renderDirectory();
  if (!$("product-catalog").hidden) {
    renderProductCompanies($("product-company").value);
    renderProducts();
  }
}
try {
  const cached = JSON.parse(localStorage.getItem(directoryCacheKey) || "null");
  if (cached && validDirectory(cached.feed) && cached.feed.revision >= directoryRevision) {
    directoryChecked = cached.checked;
    applyDirectory(cached.feed);
  }
} catch {}
directoryStatus("Directory ready");
async function refreshDirectory() {
  console.info("[PayloadSync] directory invoked cached=" + directoryRevision + " busy=" + directoryBusy);
  window.dispatchEvent(new Event("payload-data-refresh"));
  if (directoryBusy) return;
  if (navigator.onLine === false) {
    directoryStatus("Offline; using saved directory");
    return;
  }
  directoryBusy = true;
  $("directory-refresh").disabled = true;
  directoryStatus("Checking for updates");
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(location.hostname === "appassets.androidplatform.net" ? "/data/directory?check=" + Date.now() : directoryFeed + "?check=" + Date.now(), {cache:"no-store", credentials:"omit", signal:controller.signal, ...(location.hostname === "appassets.androidplatform.net" ? {headers:{"X-Payload-Feed":"1"}} : {})});
    if (!response.ok) throw new Error("HTTP " + response.status);
    const raw = await response.text();
    if (raw.length > 12000000) throw new Error("Feed too large");
    const feed = JSON.parse(raw);
    console.info("[PayloadSync] directory JS received=" + feed.revision + " cached=" + directoryRevision);
    if (!validDirectory(feed) || feed.revision < directoryRevision) throw new Error("Invalid or older directory");
    const checked = new Date().toISOString();
    localStorage.setItem(directoryCacheKey, JSON.stringify({feed,checked}));
    if (feed.revision > directoryRevision) { applyDirectory(feed); if (location.hash) window.route(); }
    console.info("[PayloadSync] directory applied=" + directoryRevision);
    directoryChecked = checked;
    directoryStatus("Directory verified online");
  } catch {
    directoryStatus("Update unavailable; using saved directory");
  } finally {
    clearTimeout(timeout);
    directoryBusy = false;
    $("directory-refresh").disabled = false;
  }
}
window.refreshPayloadDirectory = refreshDirectory;
$("directory-refresh").addEventListener("click",refreshDirectory);
document.addEventListener("visibilitychange",() => { if (!document.hidden) refreshDirectory(); });
window.addEventListener("online",refreshDirectory);
setInterval(() => { if (!document.hidden) refreshDirectory(); }, 300000);
refreshDirectory();
