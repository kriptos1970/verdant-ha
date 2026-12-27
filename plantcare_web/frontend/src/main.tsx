import {healthSymptoms,healthAreas,healthCheckNote} from "./care-notes";
import {IOSIcon,iosNavigation,iosTools,careIconName} from "./ios-icons";
import React, { useState, useEffect, useCallback, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  Leaf,
  House,
  CalendarDays,
  FlaskConical,
  Plus,
  Search,
  ArrowUpRight,
  ArrowLeft,
  Ellipsis,
  ArrowLeftRight,
  ArrowRight,
  X,
  Droplets,
  Sun,
  Sprout,
  ChevronRight,
  ChevronLeft,
  Check,
  Pencil,
  Trash2,
  Upload,
  Download,
  Settings2,
  Sparkles,
  Thermometer,
  Camera,
  BookOpen,
  BarChart3,
  RotateCw,
  Flower2,
  Menu,
  MapPin,
  Ruler,
  ShieldCheck,
  AlertCircle,
  LoaderCircle,
  ImagePlus,
  CheckCircle2,
  CircleHelp,
  RotateCcw,
} from "lucide-react";
import type {
  Plant,
  Product,
  Action,
  Settings,
  LocationMatch,
  Proposal,
  Sensor,
  Mapping,
  Measure,
  Growth,
  CareSelection,
  Treatment,
  TrashItem,
  PlantSetup,
  PropertyLevel,
  DrainageQuality,
} from "./types";
import { api, photoURL, uid, todayISO } from "./api";
import { uploadPhoto } from "./photo-upload";
import "./style.css";
import "./tokens.css";
import "./ios-layout.css";
import "./text-size-layout.css";
import {IOSProducts,IOSPlantOverview,useIOSLayout} from "./ios-layout";
import { PlantAssistant, AIModelCatalog } from "./ai-assistant";
import { AdaptiveEditor, CareInsights, placements } from "./adaptive";
import { Avatar, ProductPhoto, Modal, eventIcon, usePhoneLayout } from "./ui";
import { CareRound } from "./care-round";
import { TreatmentEditor, TreatmentPanel } from "./treatments";
import { HealthAlbum, HealthPhotoEditor } from "./health-album";
import { PlantLabel, LabelsTool } from "./plant-labels";
import { routePlant } from "./plant-links";
import { haSubscribeMessage, leaveToHomeAssistant, parentDesktopWidth } from "./ha-frame";
import { ActionGuide, PlantKnowledge, GuidesTool, DiagnosisTool } from "./health-guides";
import { SpeciesCatalog } from "./species-catalog";
import { IdentificationTool, SpeciesLibrary, BotanicalLookup, type PlantSeed } from "./knowledge";
import { CareCalendar, WeekStrip } from "./care-calendar";
import { I18nProvider, useI18n, type MessageKey, type LanguagePreference } from "./i18n";
import { TextSizeProvider } from "./text-size";
import { TextSizeControl } from "./text-size-control";
import { useCareLabels } from "./care-labels";
import { useProductLabels } from "./product-labels";
import { useDomainLabels } from "./domain-labels";
import AnalyticsPage from "./analytics-page";
import { HomeInsights } from "./home-insights";
import { PlantTrend } from "./plant-trend";
import { PlantTimeline } from "./plant-timeline";

type Page = "today" | "plants" | "care" | "products" | "more" | "analytics";
const navigation = [
  { id: "today", labelKey: "nav.today", icon: House },
  { id: "plants", labelKey: "nav.plants", icon: Leaf },
  { id: "care", labelKey: "nav.care", icon: CalendarDays },
  { id: "products", labelKey: "nav.products", icon: FlaskConical },
  { id: "more", labelKey: "nav.more", icon: Ellipsis },
] as const;
const pageTitleKeys: Record<Page, MessageKey> = {
  today: "page.overview",
  plants: "page.plants",
  care: "page.care",
  products: "page.products",
  more: "page.tools",
  analytics: "page.analytics",
};
const toolDefinitions = [
  { id: "identify", titleKey: "tools.identify.title", descKey: "tools.identify.desc", icon: Camera },
  { id: "catalog", titleKey: "tools.catalog.title", descKey: "tools.catalog.desc", icon: BookOpen },
  { id: "labels", titleKey: "tools.labels.title", descKey: "tools.labels.desc", icon: Leaf },
  { id: "guides", titleKey: "tools.guides.title", descKey: "tools.guides.desc", icon: BookOpen },
  { id: "diagnosis", titleKey: "tools.diagnosis.title", descKey: "tools.diagnosis.desc", icon: ShieldCheck },
  { id: "ai", titleKey: "tools.ai.title", descKey: "tools.ai.desc", icon: Sparkles },
  { id: "species", titleKey: "tools.species.title", descKey: "tools.species.desc", icon: BookOpen },
  { id: "sensors", titleKey: "tools.sensors.title", descKey: "tools.sensors.desc", icon: Thermometer },
  { id: "backup", titleKey: "tools.backup.title", descKey: "tools.backup.desc", icon: Upload },
  { id: "settings", titleKey: "tools.settings.title", descKey: "tools.settings.desc", icon: Settings2 },
] as const;
const categories = ["Tropicale", "Succulenta", "Aromatica", "Fiorita", "Altro"];
const kinds = [
  "Annaffia",
  "Concima",
  "Ruota",
  "Rinvasa",
  "Pota",
  "Controlla salute",
  "Aggiorna progressi",
  "Trattamento",
];
const detailTabs = [
  { id: "Scheda", key: "detail.tabs.sheet" },
  { id: "Guida", key: "detail.tabs.guide" },
  { id: "Salute", key: "detail.tabs.health" },
  { id: "Diario", key: "detail.tabs.diary" },
  { id: "Trattamenti", key: "detail.tabs.treatments" },
  { id: "Misure", key: "detail.tabs.measures" },
  { id: "AI", key: "detail.tabs.ai" },
] as const;
const healthStates = ["Eccellente", "Buona", "In difficoltà", "Malata"] as const;
const healthStateKeys: Record<string, MessageKey> = {
  Eccellente: "health.state.excellent",
  Buona: "health.state.good",
  "In difficoltà": "health.state.struggling",
  Malata: "health.state.sick",
};
const symptomKeys: Record<string, MessageKey> = {
  "Foglie gialle": "health.symptom.yellowLeaves",
  "Punte secche": "health.symptom.dryTips",
  "Foglie cadenti": "health.symptom.droopingLeaves",
  Macchie: "health.symptom.spots",
  Parassiti: "health.symptom.pests",
  "Crescita lenta": "health.symptom.slowGrowth",
};
const areaKeys: Record<string, MessageKey> = {
  Foglie: "health.area.leaves",
  "Retro foglie": "health.area.leafUnderside",
  Fusto: "health.area.stem",
  Terreno: "health.area.soil",
  Radici: "health.area.roots",
  Drenaggio: "health.area.drainage",
};
const planModeKeys: Record<string, MessageKey> = {
  Manuale: "detail.planMode.manual",
  Intelligente: "detail.planMode.smart",
  AI: "detail.planMode.ai",
};
function Botanical({ small = false }: { small?: boolean }) {
  return (
    <div className={`botanical ${small ? "small" : ""}`} aria-hidden="true">
      <div className="stem" />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <i key={i} className={`leaf leaf-${i}`} />
      ))}
      <div className="pot" />
    </div>
  );
}
function App() {
  const { t, plural, locale, formatDate } = useI18n();
  const { actionLabel, dueLabel } = useCareLabels();
  const { categoryLabel, formLabel } = useProductLabels();
  const [page, setPage] = useState<Page>("today"),
    [plants, setPlants] = useState<Plant[]>([]),
    [products, setProducts] = useState<Product[]>([]),
    [settings, setSettings] = useState<Settings>(),
    [proposals, setProposals] = useState<Proposal[]>([]),
    [selected, setSelected] = useState<string | null>(
      new URLSearchParams(location.hash.slice(1)).get("plant"),
    );
  const [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false),
    [search, setSearch] = useState(""),
    [room, setRoom] = useState("Tutte"),
    [filter, setFilter] = useState("Tutte"),
    [plantPage, setPlantPage] = useState(1),
    [productCategory, setProductCategory] = useState(""),
    [menu, setMenu] = useState(false),
    [trashOpen, setTrashOpen] = useState(false),
    [trashItems, setTrashItems] = useState<TrashItem[]>([]),
    [trashBusy, setTrashBusy] = useState(false),
    [swipeOpen, setSwipeOpen] = useState<string | null>(null);
  const [plantEditor, setPlantEditor] = useState<Plant | "new" | null>(null),
    [productEditor, setProductEditor] = useState<Product | "new" | null>(null),
    [useProduct, setUseProduct] = useState<Product | null>(null),
    [action, setAction] = useState<CareSelection | null>(null),
    [roundOpen, setRoundOpen] = useState(false),
    [cycleProduct, setCycleProduct] = useState<Product | null>(null),
    [confirm, setConfirm] = useState<{
      title: string;
      run: () => Promise<void>;
    } | null>(null),
    [tool, setTool] = useState<string | null>(null);
  const phoneLayout=useIOSLayout();
  const DETAIL_MIN=320, DETAIL_MAX=720, MAIN_MIN=420;
  const clampDetailWidth=(value:number)=>{
    const sidebar=document.querySelector<HTMLElement>(".sidebar")?.getBoundingClientRect().width??238;
    const max=Math.max(DETAIL_MIN,Math.min(DETAIL_MAX,window.innerWidth-sidebar-MAIN_MIN));
    return Math.max(DETAIL_MIN,Math.min(max,value));
  };
  const [detailWidth,setDetailWidth]=useState<number|null>(()=>{
    try{
      const value=Number(localStorage.getItem("verdant.detailWidth"));
      return Number.isFinite(value)&&value>=DETAIL_MIN?clampDetailWidth(value):null;
    }catch{return null}
  });
  const detailDrag=useRef<{x:number;width:number}|null>(null);
  useEffect(()=>{
    try{
      if(detailWidth==null)localStorage.removeItem("verdant.detailWidth");
      else localStorage.setItem("verdant.detailWidth",String(detailWidth));
    }catch{}
  },[detailWidth]);
  useEffect(()=>{
    if(detailWidth==null)return;
    const onResize=()=>setDetailWidth(value=>value==null?value:clampDetailWidth(value));
    window.addEventListener("resize",onResize);
    return()=>window.removeEventListener("resize",onResize);
  },[detailWidth]);
  const startDetailResize=(event:React.PointerEvent<HTMLDivElement>)=>{
    if(window.matchMedia("(max-width: 1000px)").matches)return;
    const detail=document.querySelector<HTMLElement>(".detail");
    if(!detail)return;
    detailDrag.current={x:event.clientX,width:detail.getBoundingClientRect().width};
    event.currentTarget.setPointerCapture(event.pointerId);
    document.body.classList.add("resizing-pane");
    event.preventDefault();
  };
  const moveDetailResize=(event:React.PointerEvent<HTMLDivElement>)=>{
    const drag=detailDrag.current;
    if(!drag)return;
    setDetailWidth(clampDetailWidth(drag.width+drag.x-event.clientX));
  };
  const endDetailResize=(event:React.PointerEvent<HTMLDivElement>)=>{
    if(!detailDrag.current)return;
    detailDrag.current=null;
    try{event.currentTarget.releasePointerCapture(event.pointerId)}catch{}
    document.body.classList.remove("resizing-pane");
  };
  const nudgeDetailWidth=(delta:number)=>{
    const current=detailWidth??document.querySelector<HTMLElement>(".detail")?.getBoundingClientRect().width??390;
    setDetailWidth(clampDetailWidth(current+delta));
  };
  const SIDEBAR_MIN=190, SIDEBAR_MAX=420;
  const clampSidebarWidth=(value:number)=>{
    const detail=document.querySelector<HTMLElement>(".detail")?.getBoundingClientRect().width??0;
    const max=Math.max(SIDEBAR_MIN,Math.min(SIDEBAR_MAX,window.innerWidth-detail-MAIN_MIN));
    return Math.max(SIDEBAR_MIN,Math.min(max,value));
  };
  const [sidebarWidth,setSidebarWidth]=useState<number|null>(()=>{
    try{
      const value=Number(localStorage.getItem("verdant.sidebarWidth"));
      return Number.isFinite(value)&&value>=SIDEBAR_MIN?clampSidebarWidth(value):null;
    }catch{return null}
  });
  const sidebarDrag=useRef<{x:number;width:number}|null>(null);
  useEffect(()=>{
    try{
      if(sidebarWidth==null)localStorage.removeItem("verdant.sidebarWidth");
      else localStorage.setItem("verdant.sidebarWidth",String(sidebarWidth));
    }catch{}
  },[sidebarWidth]);
  useEffect(()=>{
    if(sidebarWidth==null)return;
    const onResize=()=>setSidebarWidth(value=>value==null?value:clampSidebarWidth(value));
    window.addEventListener("resize",onResize);
    return()=>window.removeEventListener("resize",onResize);
  },[sidebarWidth]);
  const startSidebarResize=(event:React.PointerEvent<HTMLDivElement>)=>{
    if(window.matchMedia("(max-width: 760px)").matches)return;
    const sidebar=document.querySelector<HTMLElement>(".sidebar");
    if(!sidebar)return;
    sidebarDrag.current={x:event.clientX,width:sidebar.getBoundingClientRect().width};
    event.currentTarget.setPointerCapture(event.pointerId);
    document.body.classList.add("resizing-pane");
    event.preventDefault();
  };
  const moveSidebarResize=(event:React.PointerEvent<HTMLDivElement>)=>{
    const drag=sidebarDrag.current;
    if(!drag)return;
    setSidebarWidth(clampSidebarWidth(drag.width+event.clientX-drag.x));
  };
  const endSidebarResize=(event:React.PointerEvent<HTMLDivElement>)=>{
    if(!sidebarDrag.current)return;
    sidebarDrag.current=null;
    try{event.currentTarget.releasePointerCapture(event.pointerId)}catch{}
    document.body.classList.remove("resizing-pane");
  };
  const nudgeSidebarWidth=(delta:number)=>{
    const current=sidebarWidth??document.querySelector<HTMLElement>(".sidebar")?.getBoundingClientRect().width??238;
    setSidebarWidth(clampSidebarWidth(current+delta));
  };
  const [phoneCollectionMode,setPhoneCollectionMode]=useState("Piante");
  const [plantSeed,setPlantSeed]=useState<PlantSeed>();
  const preparePlant=(seed:PlantSeed)=>{setPlantSeed(seed);setPlantEditor("new")};
  const reload = useCallback(async () => {
    const [p, f, s, a] = await Promise.all([
      api<Plant[]>("plants?summary=true"),
      api<Product[]>("fertilizers"),
      api<Settings>("settings"),
      api<Proposal[]>("proposals"),
    ]);
    setPlants(p);
    setProducts(f);
    setSettings(s);
    setProposals(a);
  }, []);
  useEffect(() => {
    reload()
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [reload]);
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible")
        void reload().catch((e) => setError(e.message));
    };
    const timer = setInterval(refresh, 60000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [reload]);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(""), 5000);
    return () => clearTimeout(t);
  }, [notice]);
  useEffect(() => {
    const onHash = () =>
      setSelected(new URLSearchParams(location.hash.slice(1)).get("plant"));
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  useEffect(()=>{
    if(window.parent===window)return;
    const properties=(event:MessageEvent)=>{if(event.source!==window.parent||event.origin!==location.origin||event.data?.type!=="home-assistant/properties")return;const id=routePlant(event.data.route?.path);if(id){setSelected(id);location.hash=`plant=${id}`}};
    window.addEventListener("message",properties);
    window.parent.postMessage(haSubscribeMessage(parentDesktopWidth()), location.origin);
    return()=>{window.removeEventListener("message",properties);window.parent.postMessage({type:"home-assistant/unsubscribe-properties"},location.origin)};
  },[]);
  const run = async (fn: () => Promise<unknown>, message = "Salvato") => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await fn();
      await reload();
      if (message) setNotice(message);
    } catch (e) {
      const message = (e as Error).message;
      const code = (e as Error & { code?: string }).code;
      if (code === "validation" && document.querySelector("dialog[open]")) {
        console.warn("Errore di validazione gestito dal form:", message);
      } else {
        setError(message);
      }
      throw e;
    } finally {
      setBusy(false);
    }
  };
  const safeRun = (fn: () => Promise<unknown>, message?: string) => {
    void run(fn, message).catch(() => {});
  };
  const loadTrash = async () => {
    setTrashBusy(true);
    try {
      const data = await api<{ items: TrashItem[] }>("trash");
      setTrashItems(data.items);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setTrashBusy(false);
    }
  };
  const openTrash = () => {
    setTrashOpen(true);
    void loadTrash();
  };
  const restoreTrash = async (item: TrashItem) => {
    try {
      await run(
        () =>
          api(`trash/${item.id}/restore?version=${item._version}`, {
            method: "POST",
          }),
        t("trash.restored"),
      );
      await loadTrash();
    } catch {
      // run already reported the error.
    }
  };
  const purgeTrash = (item: TrashItem) =>
    setConfirm({
      title: t("trash.confirm", { name: item.name }),
      run: async () => {
        await run(
          () =>
            api(`trash/${item.id}?version=${item._version}`, {
              method: "DELETE",
            }),
          t("trash.deleted"),
        );
        await loadTrash();
        setConfirm(null);
      },
    });
  const rooms = [...new Set(plants.map((p) => p.room))].sort();
  const productCategories = [
    ...new Set(products.map((p) => p.category).filter(Boolean)),
  ].sort() as string[];
  const filteredProducts = products.filter(
    (p) => !productCategory || p.category === productCategory,
  );
  const latestPlan = plants
    .map((p) => p.adaptivePlan)
    .filter((plan): plan is NonNullable<typeof plan> => !!plan)
    .sort((a, b) => b.generatedAt.localeCompare(a.generatedAt))[0];
  const allActions = plants
    .flatMap((p) => p._actions)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const due = allActions.filter((a) => a.daysUntil === 0);
  const homeDue = allActions
    .filter((action) => action.kind === "Annaffia" && action.daysUntil <= 0)
    .sort((a, b) => a.daysUntil - b.daysUntil)
    .filter((action, index, list) => list.findIndex((item) => item.plantID === action.plantID) === index)
    .slice(0, 3)
    .flatMap((action) => {
      const plant = plants.find((item) => item.id === action.plantID);
      return plant ? [{ action, plant }] : [];
    });
  const filtered = plants.filter(
    (p) =>
      (room === "Tutte" || p.room === room) &&
      `${p.name} ${p.species} ${p.room}`
        .toLowerCase()
        .includes(search.toLowerCase()) &&
      (filter === "Tutte" ||
        (filter === "Da curare" && p._actions.some((a) => a.daysUntil === 0)) ||
        (filter === "Rischio animali" &&
          p.safetyProfile?.poisonousToPets === true)),
  );
  const orderedPlants = phoneLayout
    ? [...filtered].sort((a, b) => a.name.localeCompare(b.name, locale))
    : filtered;
  const plantPageSize = 12;
  const plantPageCount = Math.max(
    1,
    Math.ceil(orderedPlants.length / plantPageSize),
  );
  const plantPageCurrent = Math.min(plantPage, plantPageCount);
  const visiblePlants = orderedPlants.slice(
    (plantPageCurrent - 1) * plantPageSize,
    plantPageCurrent * plantPageSize,
  );
  useEffect(() => setPlantPage(1), [search, room, filter]);
  useEffect(() => {
    if (plantPage > plantPageCount) setPlantPage(plantPageCount);
  }, [plantPage, plantPageCount]);
  const changePlantPage = (next: number) => {
    setPlantPage(next);
    window.scrollTo({
      top: 0,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  };
  const [detailPlant,setDetailPlant]=useState<Plant>();
  const [detailError,setDetailError]=useState(''),[detailRetry,setDetailRetry]=useState(0);
  const selectedSummary=plants.find(p=>p.id===selected);
  useEffect(()=>{
    let current=true;setDetailPlant(undefined);setDetailError('');
    if(selectedSummary)api<Plant>(`plants/${selectedSummary.id}`).then(p=>{if(current)setDetailPlant(p)}).catch(e=>{if(current)setDetailError(e.message)});
    return()=>{current=false};
  },[selectedSummary?.id,selectedSummary?._version,detailRetry]);
  const selectedPlant=detailPlant?.id===selectedSummary?.id&&detailPlant?._version===selectedSummary?._version?detailPlant:undefined;
  useEffect(()=>{
    if(detailWidth==null&&sidebarWidth==null)return;
    const sidebar=sidebarWidth??document.querySelector<HTMLElement>(".sidebar")?.getBoundingClientRect().width??0;
    const detail=detailWidth??document.querySelector<HTMLElement>(".detail")?.getBoundingClientRect().width??0;
    if(!detail)return;
    const overflow=sidebar+detail+MAIN_MIN-window.innerWidth;
    if(overflow<=0)return;
    if(detailWidth!=null){
      const nextDetail=Math.max(DETAIL_MIN,detail-overflow);
      setDetailWidth(nextDetail);
      const remaining=overflow-(detail-nextDetail);
      if(remaining>0&&sidebarWidth!=null)setSidebarWidth(Math.max(SIDEBAR_MIN,sidebar-remaining));
    }else if(sidebarWidth!=null){
      setSidebarWidth(Math.max(SIDEBAR_MIN,sidebar-overflow));
    }
  },[detailWidth,sidebarWidth,selectedSummary]);
  const openPlant = (id: string | null) => {
    setSelected(id);
    history.replaceState(
      null,
      "",
      id
        ? `#plant=${encodeURIComponent(id)}`
        : location.pathname + location.search,
    );
  };
  const moveToTrash = (plant: Plant) => {
    setSwipeOpen(null);
    if (selected === plant.id) openPlant(null);
    safeRun(
      () =>
        api(`plants/${plant.id}?version=${plant._version}`, {
          method: "DELETE",
        }),
      t("trash.moved"),
    );
  };
  useEffect(() => {
    if (!swipeOpen) return;
    const close = (event: PointerEvent) => {
      const current =
        event.target instanceof Element
          ? event.target.closest(".plant-swipe.is-open")
          : null;
      if (!current) setSwipeOpen(null);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [swipeOpen]);
  const emptyTrash = () =>
    setConfirm({
      title: plural("trash.emptyConfirm", trashItems.length),
      run: async () => {
        await run(() => api("trash", { method: "DELETE" }), t("trash.emptied"));
        await loadTrash();
        setTrashOpen(false);
        setConfirm(null);
      },
    });
  const navigate = (p: Page) => {
    setPage(p);    openPlant(null);
    setMenu(false);
    setSearch("");
    setRoom("Tutte");
  };
  const activeTool = tool ? toolDefinitions.find((item) => item.id === tool) : undefined;
  const pageTitle = page === "plants"
    ? (room === "Tutte" ? t("page.allPlants") : room)
    : page === "more"
      ? (activeTool ? t(activeTool.titleKey) : t("page.tools"))
      : t(pageTitleKeys[page]);
  return (
    <div
      className={`app ${settings?.ingress && window.parent!==window ? "in-ha" : ""} ${selectedSummary ? "has-detail" : ""} ${["today", "plants", "care"].includes(page) ? "native-split" : ""}`}
      style={({
        ...(sidebarWidth!=null&&!phoneLayout?{"--sidebar":`${sidebarWidth}px`}:{}),
        ...(detailWidth!=null?{"--detail":`${detailWidth}px`}:{}),
      } as React.CSSProperties)}
    >
      <a className="skip-link" href="#main-content" onClick={(event) => {
        event.preventDefault(); // The URL fragment is reserved for plant links.
        document.getElementById("main-content")?.focus();
      }}>
        {t("app.skipToContent")}
      </a>
      <aside className={`sidebar ${menu ? "open" : ""}`}>
        <a
          className="brand"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            navigate("today");
          }}
        >
          <div className="brand-mark">
            <Leaf size={24} />
          </div>
          <span>
            Verdant<small>{t("app.brandTagline")}</small>
          </span>
        </a>
        <div className="sidebar-label">{t("app.collection")}</div>
        <nav aria-label={t("nav.main")}>
          {navigation.map((item) => (
            <button
              key={item.id}
              className={page === item.id ? "active" : ""}
              aria-current={page === item.id ? "page" : undefined}
              onClick={() => navigate(item.id)}
            >
              <item.icon size={19} />
              {t(item.labelKey)}
              {item.id === "care" && due.length > 0 && <b>{due.length}</b>}
            </button>
          ))}
          <button
            className={page === "analytics" ? "active" : ""}
            aria-current={page === "analytics" ? "page" : undefined}
            onClick={() => navigate("analytics")}
          >
            <BarChart3 size={19} />
            {t("nav.analytics")}
          </button>
        </nav>
        <div className="sidebar-label rooms-label">
          {t("app.environments")} <span>{rooms.length}</span>
        </div>
        <nav className="rooms" aria-label={t("nav.rooms")}>
          {rooms.map((r) => (
            <button
              key={r}
              className={page === "plants" && room === r ? "active" : ""}
              aria-current={page === "plants" && room === r ? "true" : undefined}
              onClick={() => {
                setPage("plants");
                setRoom(r);
                openPlant(null);
                setMenu(false);
              }}
            >
              <MapPin size={16} />
              {r}
              <small>{plants.filter((p) => p.room === r).length}</small>
            </button>
          ))}
          {rooms.length === 0 && (
            <p className="muted sidebar-empty">
              {t("app.emptyRooms")}
            </p>
          )}
        </nav>
        <div className="sidebar-bottom">
          {settings?.ingress ? (
            <button
              type="button"
              className="ha-home-link"
              aria-label={t("app.backToHomeAssistant")}
              title={t("app.backToHomeAssistant")}
              onClick={() =>
                leaveToHomeAssistant(
                  window.parent !== window,
                  window.parent,
                  window,
                )
              }
            >
              <House size={17} aria-hidden="true" />
              <span>
                Home Assistant
                <small>{t("app.backToHomeAssistant")}</small>
              </span>
            </button>
          ) : (
            <>
              <span className="connection-dot" />
              <div>
                Home Assistant
                <small>{t("app.localArchive")} · {settings?.version || "…"}</small>
              </div>
            </>
          )}
          <button
            className="icon-button"
            aria-label={t("app.settingsAria")}
            onClick={() => {
              navigate("more");
              setTool("settings");
            }}
          >
            <Settings2 size={18} />
          </button>
        </div>
      </aside>
      {menu && (
        <button
          className="sidebar-scrim"
          aria-label={t("app.closeMenu")}
          onClick={() => setMenu(false)}
        />
      )}
      <main id="main-content" tabIndex={-1} data-page={page} data-collection-mode={phoneCollectionMode} data-tool={tool||""}>
        <header className="topbar">
          <button
            className="icon-button mobile-menu"
            aria-label={t("app.openMenu")}
            onClick={() => setMenu(true)}
          >
            <Menu size={21} />
          </button>
          <div className="breadcrumb">
            {t("app.breadcrumb")} <ChevronRight size={14} />
            <strong>
              {page === "analytics" ? t("nav.analytics") : t(navigation.find((n) => n.id === page)?.labelKey ?? "nav.more")}
            </strong>
          </div>
          <div className="topbar-right">
            <span className="local-badge">
              <span className="connection-dot" /> {t("app.localArchive")}
            </span>
            <button
              className="button primary compact"
              aria-label={page === "products" ? t("app.newProduct") : t("app.newPlant")}
              onClick={() =>
                page === "products"
                  ? setProductEditor("new")
                  : setPlantEditor("new")
              }
            >
              <Plus size={17} />
              <span>
                {page === "products" ? t("app.newProduct") : t("app.newPlant")}
              </span>
            </button>
          </div>
        </header>
        <div className="content">
          {page==="more"&&tool&&<button className="ios-tool-back text-button" onClick={()=>setTool(null)}><ArrowLeft size={19}/>{t("app.toolsBack")}</button>}
          <div className="ios-title-row">
            <h1 className="ios-page-title">{pageTitle}</h1>
            {page === "plants" && (
              <button
                className="ios-title-action"
                aria-label={t("trash.open")}
                onClick={openTrash}
              >
                <Trash2 size={21} />
              </button>
            )}
          </div>
          <div aria-live="polite">
            {error && (
              <div className="alert error">
                <AlertCircle size={18} />
                <span>{error}</span>
                <button
                  className="icon-button"
                  onClick={() => setError("")}
                  aria-label={t("app.errorClose")}
                >
                  <X size={16} />
                </button>
              </div>
            )}
          </div>
          {loading ? (
            <div className="loading">
              <LoaderCircle className="spin" />
              {t("app.loading")}
            </div>
          ) : (
            <>
              {page === "today" && (
                <>
                  <div className="page-heading home-heading">
                    <div>
                      <div className="eyebrow">
                        {formatDate(new Date(), { weekday: "long", day: "numeric", month: "long" })}
                      </div>
                      <h1>
                        {new Date().getHours() < 12
                          ? t("home.greeting.morning")
                          : new Date().getHours() < 18
                            ? t("home.greeting.afternoon")
                            : t("home.greeting.evening")}{" "}
                        <span aria-hidden="true">🌿</span>
                      </h1>
                      <p>{t("home.intro")}</p>
                    </div>
                    <div className="home-heading-side">
                      {latestPlan && (
                        <div
                          className="home-weather"
                          title={latestPlan.locationName}
                          aria-label={t("home.weatherAria", {
                            temperature: Math.round(latestPlan.averageTemperature),
                            location: latestPlan.locationName,
                          })}
                        >
                          <Sun size={18} className="desktop-symbol" aria-hidden="true" />
                          <IOSIcon
                            name={latestPlan.precipitationNextWeek > 8 ? "cloudRain" : "sunHaze"}
                            size={22}
                            className="mobile-symbol"
                          />
                          <strong>
                            {Math.round(latestPlan.averageTemperature)}°C
                          </strong>
                          <small>
                            {latestPlan.locationName.split(",")[0]}
                          </small>
                        </div>
                      )}
                      <span className="heading-icon">
                        <Sun size={28} className="desktop-symbol" />
                        <IOSIcon name="sunHaze" size={32} className="mobile-symbol" />
                      </span>
                    </div>
                  </div>
                  <WeekStrip
                    actions={allActions}
                    zone={settings?.timezone || "Europe/Rome"}
                    onOpen={() => setPage("care")}
                  />
                  <section className="hero home-hero">
                    <div>
                      <span className="eyebrow">{t("home.heroEyebrow")}</span>
                      <h2>
                        {plants.length === 0
                          ? t("home.heroEmptyTitle")
                          : due.length > 0
                            ? plural("home.heroDueTitle", due.length)
                            : t("home.heroOkTitle")}
                      </h2>
                      <p>
                        {plants.length === 0
                          ? t("home.heroEmptyText")
                          : due.length > 0
                            ? t("home.heroDueText")
                            : t("home.heroOkText")}
                      </p>
                      <button
                        className="button hero-button"
                        onClick={() =>
                          plants.length
                            ? due.length
                              ? setRoundOpen(true)
                              : setPage("care")
                            : setPlantEditor("new")
                        }
                      >
                        {plants.length
                          ? due.length
                            ? t("home.openRound")
                            : t("home.viewCalendar")
                          : t("home.addPlant")}
                        <ArrowRight size={17} />
                      </button>
                    </div>
                    <Botanical />
                  </section>
                  <div className="stats home-stats">
                    <div>
                      <span className="home-stat-icon">
                        <IOSIcon name="leaf" size={22} />
                      </span>
                      <strong>{plants.length}</strong>
                      <small>{t("home.stats.collection")}</small>
                    </div>
                    <div>
                      <span className="home-stat-icon water">
                        <IOSIcon name="water" size={22} />
                      </span>
                      <strong>{due.length}</strong>
                      <small>{t("home.stats.today")}</small>
                    </div>
                    <div>
                      <span className="home-stat-icon earth">
                        <IOSIcon name="home" size={22} />
                      </span>
                      <strong>{rooms.length}</strong>
                      <small>{t("home.stats.rooms")}</small>
                    </div>
                  </div>
                  {homeDue.length > 0 && (
                    <section className="home-attention">
                      <div className="section-heading">
                        <div>
                          <h2>{t("home.attention")}</h2>
                          <p>{t("home.attentionSubtitle")}</p>
                        </div>
                      </div>
                      {homeDue.map(({ action, plant }) => (
                        <HomeCareRow
                          key={action.id}
                          action={action}
                          plant={plant}
                          onOpen={() => openPlant(plant.id)}
                          onAction={() =>
                            setAction({ plant, kind: action.kind, scheduled: action })
                          }
                        />
                      ))}
                    </section>
                  )}
                  <HomeInsights
                    onOpenAnalytics={() => setPage("analytics")}
                  />
                  {proposals.length > 0 && (
                    <section className="ai-banner">
                      <Sparkles size={22} />
                      <div>
                        <strong>
                          {plural("home.ai", proposals.length)}
                        </strong>
                        <p>{t("home.aiText")}</p>
                      </div>
                      <button
                        className="text-button"
                        onClick={() => {
                          setPage("more");
                          setTool("ai");
                        }}
                      >
                        {t("home.examine")} <ChevronRight size={17} />
                      </button>
                    </section>
                  )}
                </>
              )}
              {page === "plants" && (
                <>
                  <div className="page-heading">
                    <div>
                      <div className="eyebrow">{t("plants.eyebrow")}</div>
                      <h1>{room === "Tutte" ? t("plants.title") : room}</h1>
                      <p>
                        {t("plants.summary", { plants: plants.length, rooms: rooms.length })}
                      </p>
                    </div>
                    <div className="collection-heading-actions">
                      <button className="text-button" onClick={openTrash}>
                        <Trash2 size={16} />
                        {t("trash.open")}
                      </button>
                      <Leaf className="muted" size={30} />
                    </div>
                  </div>
                  <div className="collection-toolbar">
                    <label className="search">
                      <Search size={18} />
                      <input
                        aria-label={t("plants.searchAria")}
                        placeholder={t("plants.searchPlaceholder")}
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                      />
                    </label>
                    <select
                      aria-label={t("plants.roomFilterAria")}
                      value={room}
                      onChange={(e) => setRoom(e.target.value)}
                    >
                      <option value="Tutte">{t("plants.allRooms")}</option>
                      {rooms.map((r) => (
                        <option key={r}>{r}</option>
                      ))}
                    </select>
                  </div>
                  <div className="ios-collection-controls"><div className="segmented">{["Piante","Ambienti"].map(m=><button key={m} aria-pressed={phoneCollectionMode===m} className={phoneCollectionMode===m?"selected":""} onClick={()=>setPhoneCollectionMode(m)}>{m==="Piante"?t("plants.modePlants"):t("plants.modeRooms")}</button>)}</div><select aria-label={t("plants.filterAria")} value={filter} onChange={e=>setFilter(e.target.value)}>{["Tutte","Da curare","Rischio animali"].map(f=><option key={f} value={f}>{f==="Tutte"?t("plants.filterAll"):f==="Da curare"?t("plants.filterDue"):t("plants.filterPetRisk")}</option>)}</select></div>
                  {phoneCollectionMode==="Ambienti"&&<div className="ios-rooms">{rooms.filter(r=>!search||r.toLocaleLowerCase().includes(search.toLocaleLowerCase())).map(r=><button key={r} onClick={()=>{setRoom(r);setPhoneCollectionMode("Piante")}}><MapPin size={30}/><span><strong>{r}</strong><small>{plants.filter(p=>p.room===r).length} {plural("plants.roomCount", plants.filter(p=>p.room===r).length)}</small></span><ChevronRight size={20}/></button>)}</div>}
                  <div className="chips">
                    {["Tutte", "Da curare", "Rischio animali"].map((f) => (
                      <button
                        key={f}
                        className={filter === f ? "selected" : ""}
                        onClick={() => setFilter(f)}
                      >
                        {f === "Tutte" ? t("plants.filterAll") : f === "Da curare" ? t("plants.filterDue") : t("plants.filterPetRisk")}
                      </button>
                    ))}
                  </div>
                  {filtered.length ? (
                    <>
                      <div className="plant-grid">
                        {visiblePlants.map((p) => (
                          <SwipeRow
                            key={p.id}
                            open={swipeOpen === p.id}
                            onOpen={() => setSwipeOpen(p.id)}
                            onClose={() =>
                              setSwipeOpen((current) =>
                                current === p.id ? null : current,
                              )
                            }
                            onDelete={() => moveToTrash(p)}
                            deleteLabel={t("plants.swipeDelete")}
                            deleteAria={t("plants.swipeDeleteAria", {
                              name: p.name,
                            })}
                          >
                            <PlantCard
                              plant={p}
                              onClick={() => openPlant(p.id)}
                              onWater={(plant) => setAction({ plant, kind: "Annaffia" })}
                              onEdit={(plant) => setPlantEditor(plant)}
                              onDelete={(plant) =>
                                setConfirm({
                                  title: t("trash.moveConfirm", { name: plant.name }),
                                  run: async () => {
                                    await run(
                                      () =>
                                        api(
                                          `plants/${plant.id}?version=${plant._version}`,
                                          { method: "DELETE" },
                                        ),
                                      t("trash.moved"),
                                    );
                                    if (selected === plant.id) openPlant(null);
                                  },
                                })
                              }
                            />
                          </SwipeRow>
                        ))}
                      </div>
                      <ArchivePagination
                        label={t("plants.paginationLabel")}
                        page={plantPageCurrent}
                        size={plantPageSize}
                        total={orderedPlants.length}
                        onPage={changePlantPage}
                      />
                    </>
                  ) : plants.length ? (
                    <div className="empty-state">
                      <Search />
                      <h2>{t("plants.noResults")}</h2>
                      <p>{t("plants.noResultsText")}</p>
                    </div>
                  ) : (
                    <EmptyCollection
                      onAdd={() => setPlantEditor("new")}
                      onImport={() => {
                        navigate("more");
                        setTool("backup");
                      }}
                    />
                  )}
                </>
              )}
              {page === "care" && (
                <>
                  <div className="page-heading">
                    <div>
                      <div className="eyebrow">{t("care.pageEyebrow")}</div>
                      <h1>{t("care.pageTitle")}</h1>
                      <p>{t("care.pageSubtitle")}</p>
                    </div>
                    <CalendarDays size={30} className="muted" />
                  </div>
                  <CareCalendar
                    plants={plants}
                    actions={allActions}
                    room={room}
                    setRoom={setRoom}
                    zone={settings?.timezone || "Europe/Rome"}
                    onRound={() => setRoundOpen(true)}
                    onOpenPlant={openPlant}
                    onAction={(a) => {
                      const plant = plants.find((p) => p.id === a.plantID);
                      if (plant)
                        setAction({ plant, kind: a.kind, scheduled: a });
                    }}
                    onPostpone={(a) => {
                      const plant = plants.find((p) => p.id === a.plantID);
                      if (plant)
                        setAction({
                          plant,
                          kind: a.kind,
                          scheduled: a,
                          postponed: true,
                        });
                    }}
                    onEditEvent={(plant, event) =>
                      setAction({ plant, kind: event.kind, event })
                    }
                  />
                </>
              )}
              {page === "products" && (
                <>
                  <div className="page-heading">
                    <div>
                      <div className="eyebrow">{t("products.eyebrow")}</div>
                      <h1>{t("products.title")}</h1>
                      <p>{t("products.subtitle")}</p>
                    </div>
                    <FlaskConical size={30} className="muted" />
                  </div>
                  <IOSProducts products={products} onEdit={setProductEditor} onCycle={setCycleProduct} onUse={setUseProduct} onDelete={p=>setConfirm({title:`Eliminare ${p.name}?`,run:async()=>{await run(()=>api(`fertilizers/${p.id}?version=${p._version}`,{method:"DELETE"}),"Prodotto eliminato");setConfirm(null)}})}/>
                  {products.length > 0 && productCategories.length > 0 && (
                    <div className="collection-toolbar product-toolbar">
                      <label className="product-category-filter">
                        {t("products.categoryFilter")}
                        <select
                          aria-label={t("products.categoryFilter")}
                          value={productCategory}
                          onChange={(e) => setProductCategory(e.target.value)}
                        >
                          <option value="">{t("products.allCategories")}</option>
                          {productCategories.map((c) => (
                            <option key={c} value={c}>
                              {categoryLabel(c)}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                  )}
                  {products.length ? filteredProducts.length ? (
                    <div className="product-grid">
                      {filteredProducts.map((p) => (
                        <section className="panel product" key={p.id}>
                          <ProductPhoto product={p}/>
                          <h2>{p.name}</h2>
                          <p>{p.brand || t("products.brandUnknown")}</p>
                          {p.applicationIntervalDays && (
                            <span className="pill">
                              {plural("care.everyDays", p.applicationIntervalDays)}
                            </span>
                          )}
                          <p className="product-notes">
                            {p.dosage && (
                              <strong className="product-dose">
                                {t("products.dose", { dose: p.dosage })}
                              </strong>
                            )}
                            {p.notes || t("products.noNotes")}
                          </p>
                          <div className="button-row">
                            <button
                              className="button primary"
                              disabled={!plants.length}
                              onClick={() => setCycleProduct(p)}
                            >
                              <CalendarDays size={15} />
                              {t("products.planCycle")}
                            </button>
                            <button
                              className="button secondary"
                              disabled={!plants.length}
                              onClick={() => setUseProduct(p)}
                            >
                              <CheckCircle2 size={15} />
                              {t("products.registerUse")}
                            </button>
                            <button
                              className="button secondary"
                              onClick={() => setProductEditor(p)}
                            >
                              <Pencil size={15} />
                              {t("products.edit")}
                            </button>
                            <button
                              className="icon-button danger"
                              aria-label={t("products.deleteAria", { name: p.name })}
                              onClick={() =>
                                setConfirm({
                                  title: t("products.deleteTitle", { name: p.name }),
                                  run: async () => {
                                    await run(
                                      () =>
                                        api(
                                          `fertilizers/${p.id}?version=${p._version}`,
                                          { method: "DELETE" },
                                        ),
                                      t("products.deleted"),
                                    );
                                  },
                                })
                              }
                            >
                              <Trash2 size={17} />
                            </button>
                          </div>
                        </section>
                      ))}
                    </div>
                  ) : (
                    <div className="empty-state">
                      <Search />
                      <h2>{t("products.noMatch")}</h2>
                      <p>{t("products.noMatchText")}</p>
                    </div>
                  ) : (
                    <div className="empty-state">
                      <FlaskConical />
                      <h2>{t("products.emptyTitle")}</h2>
                      <p>{t("products.emptyText")}</p>
                      <button
                        className="button primary"
                        onClick={() => setProductEditor("new")}
                      >
                        <Plus size={17} />
                        {t("products.new")}
                      </button>
                    </div>
                  )}
                </>
              )}
              {page === "analytics" && <AnalyticsPage />}
              {page === "more" && (
                <>
                  <div className="page-heading">
                    <div>
                      <div className="eyebrow">
                        {t("app.moreEyebrow")}
                      </div>
                      <h1>{t("app.moreTitle")}</h1>
                      <p>{t("app.moreSubtitle")}</p>
                    </div>
                  </div>
                  <div className="tools-grid">
                    {toolDefinitions.map((toolItem) => (
                      <React.Fragment key={toolItem.id}>
                      {toolItem.id==="identify"&&<h2 className="ios-tool-group ios-discover">{t("tools.group.discover")}</h2>}
                      {toolItem.id==="labels"&&<h2 className="ios-tool-group ios-assistance">{t("tools.group.assistance")}</h2>}
                      {toolItem.id==="ai"&&<h2 className="ios-tool-group ios-manage">{t("tools.group.management")}</h2>}
                      <button
                        data-tool={toolItem.id}
                        className={`tool-card ${tool === toolItem.id ? "selected" : ""}`}
                        key={toolItem.id}
                        onClick={() => setTool(toolItem.id)}
                      >
                        <span>
                          <toolItem.icon size={23} className="desktop-symbol"/><IOSIcon name={iosTools[toolItem.id]} size={23} className="mobile-symbol"/>
                        </span>
                        <div>
                          <strong>{t(toolItem.titleKey)}</strong>
                          <small>{t(toolItem.descKey)}</small>
                        </div>
                        <ChevronRight size={18} />
                      </button>
                      </React.Fragment>
                    ))}
                  </div>
                  {tool === "labels" && <LabelsTool plants={plants} settings={settings} onOpen={openPlant}/>}
                  {tool === "guides" && <GuidesTool plants={plants}/>}
                  {tool === "diagnosis" && <DiagnosisTool plants={plants} onOpen={openPlant}/>}
                  {tool === "identify" && <IdentificationTool settings={settings} onPrepare={preparePlant}/>}
                  {tool === "catalog" && <SpeciesCatalog settings={settings} onPrepare={preparePlant}/>}
                  {tool === "species" && <SpeciesLibrary settings={settings} onPrepare={preparePlant}/>}
                  {tool === "backup" && (
                    <BackupTool run={run} />
                  )}
                  {tool === "settings" && settings && (
                    <SettingsTool settings={settings} run={run} />
                  )}
                  {tool === "sensors" && (
                    <SensorsTool
                      plants={plants}
                      settings={settings}
                      run={run}
                    />
                  )}
                  {tool === "ai" && (
                    <section className="panel">
                      <div className="section-heading">
                        <h2>
                          <Sparkles size={19} />
                          Piano AI
                        </h2>
                        <button
                          className="button primary"
                          disabled={busy || !settings?.aiConfigured}
                          onClick={() =>
                            safeRun(
                              () => api("ai/analyze", { method: "POST" }),
                              "Analisi completata",
                            )
                          }
                        >
                          {busy ? (
                            <LoaderCircle className="spin" size={17} />
                          ) : (
                            <Sparkles size={17} />
                          )}
                          Analizza ora
                        </button>
                      </div>
                      <p className="muted">
                        {settings?.aiConfigured
                          ? `${settings.aiProvider} · ${settings.aiModel}. Analisi programmata alle ${settings.aiUpdateTime}. ${settings.autoApplyAI ? "Applicazione automatica attiva." : "Le modifiche richiedono la tua conferma."}`
                          : "Configura provider, modello e chiave nelle opzioni dell’add-on Home Assistant."}
                      </p>
                      <AIModelCatalog settings={settings} onChanged={()=>run(async()=>{},"Modello aggiornato")}/>
                      {settings?.aiStatus && <><p>{settings.aiStatus.summary}</p>{settings.aiStatus.notificationError && <p className="muted small-text">{settings.aiStatus.notificationError}</p>}</>}
                      {settings?.aiStatus?.plants?.length ? (
                        <details className="guide-tip">
                          <summary>{t("tools.ai.contextTitle")}</summary>
                          {settings.aiStatus.plants.map((p) => (
                            <div key={p.plantID}>
                              <strong>{p.name}</strong>
                              <p className="small-text">
                                {p.temperature != null ? t("tools.ai.contextTemperature", { value: p.temperature, entity: p.temperatureEntity || "—" }) : t("tools.ai.contextNoTemperature")}
                                {" · "}
                                {p.humidity != null ? t("tools.ai.contextHumidity", { value: p.humidity, entity: p.humidityEntity || "—" }) : t("tools.ai.contextNoHumidity")}
                              </p>
                              {p.weather && (p.weather.currentTemperature != null || p.weather.error) && (
                                <p className="small-text">
                                  {p.weather.error
                                    ? p.weather.error
                                    : t("tools.ai.contextWeather", {
                                        temp: p.weather.currentTemperature ?? "—",
                                        humidity: p.weather.currentHumidity ?? "—",
                                        time: p.weather.fetchedAt ? p.weather.fetchedAt.slice(0, 16).replace("T", " ") : "—",
                                      })}
                                </p>
                              )}
                              {p.missingInputs?.length ? <p className="small-text">{t("tools.ai.contextMissing", { items: p.missingInputs.join(", ") })}</p> : null}
                            </div>
                          ))}
                        </details>
                      ) : null}
                      <p className="muted small-text">L’analisi invia i dati testuali delle piante in modalità AI al provider configurato e può consumare credito API. Le foto non vengono inviate.</p>
                      {proposals.length ? (
                        proposals.map((p) => (
                          <div className="proposal" key={p.id}>
                            <h3>{p.plantName}</h3>
                            <div className="proposal-numbers">
                              <span>
                                Acqua{" "}
                                <b>
                                  {p.currentWateringDays} →{" "}
                                  {p.proposedWateringDays} g
                                </b>
                              </span>
                              <span>
                                Concime{" "}
                                <b>
                                  {p.currentFertilizingDays || "—"} →{" "}
                                  {p.proposedFertilizingDays} g
                                </b>
                              </span>
                            </div>
                            <p>{p.reason}</p><p className="muted small-text">{p.provider} · {p.model}</p>
                            {p.stale && (
                              <p className="danger">
                                La scheda è cambiata. Esegui una nuova analisi.
                              </p>
                            )}
                            <div className="button-row">
                              <button
                                className="button primary"
                                disabled={busy || p.stale}
                                onClick={() =>
                                  safeRun(
                                    () =>
                                      api(`proposals/${p.plantID}/apply`, {
                                        method: "POST",
                                      }),
                                    "Piano applicato",
                                  )
                                }
                              >
                                <Check size={16} />
                                Applica
                              </button>
                              <button
                                className="button secondary"
                                disabled={busy}
                                onClick={() =>
                                  safeRun(
                                    () =>
                                      api(`proposals/${p.plantID}`, {
                                        method: "DELETE",
                                      }),
                                    "Proposta rimossa",
                                  )
                                }
                              >
                                Rifiuta
                              </button>
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="gentle-empty">
                          <Sparkles size={25} />
                          <p>Non ci sono proposte da esaminare.</p>
                        </div>
                      )}
                    </section>
                  )}
                </>
              )}
              <footer className="page-footer">
                <Leaf size={13} />
                {t("app.footer")}
              </footer>
            </>
          )}
        </div>
      </main>
      {!phoneLayout && <div
        className="sidebar-resizer"
        role="separator"
        aria-orientation="vertical"
        aria-label={t("app.resizeSidebar")}
        aria-valuenow={Math.round(sidebarWidth??238)}
        aria-valuemin={190}
        aria-valuemax={420}
        title={t("app.resizeSidebarHint")}
        tabIndex={0}
        onPointerDown={startSidebarResize}
        onPointerMove={moveSidebarResize}
        onPointerUp={endSidebarResize}
        onPointerCancel={endSidebarResize}
        onDoubleClick={()=>setSidebarWidth(null)}
        onKeyDown={event=>{
          if(event.key==="ArrowRight"){event.preventDefault();nudgeSidebarWidth(16)}
          else if(event.key==="ArrowLeft"){event.preventDefault();nudgeSidebarWidth(-16)}
          else if(event.key==="Home"){event.preventDefault();setSidebarWidth(null)}
        }}
      />}
      {!phoneLayout && (selectedSummary || ["today","plants","care"].includes(page)) && <div
        className="detail-resizer"
        role="separator"
        aria-orientation="vertical"
        aria-label={t("detail.resizePanel")}
        aria-valuenow={Math.round(detailWidth??390)}
        aria-valuemin={320}
        aria-valuemax={720}
        title={t("detail.resizePanelHint")}
        tabIndex={0}
        onPointerDown={startDetailResize}
        onPointerMove={moveDetailResize}
        onPointerUp={endDetailResize}
        onPointerCancel={endDetailResize}
        onDoubleClick={()=>setDetailWidth(null)}
        onKeyDown={event=>{
          if(event.key==="ArrowLeft"){event.preventDefault();nudgeDetailWidth(16)}
          else if(event.key==="ArrowRight"){event.preventDefault();nudgeDetailWidth(-16)}
          else if(event.key==="Home"){event.preventDefault();setDetailWidth(null)}
        }}
      />}
      {selectedSummary && !selectedPlant && <aside className="detail">{detailError?<><p role="alert">{detailError}</p><button className="button primary" onClick={()=>setDetailRetry(v=>v+1)}>{t("common.retry")}</button></>:<p role="status">{t("app.detailOpening")}</p>}<button className="button secondary" onClick={()=>openPlant(null)}>{t("app.closeDetail")}</button></aside>}
      {!selectedSummary && ["today", "plants", "care"].includes(page) && (
        <aside className="detail empty-native-detail">
          <Leaf size={64} />
          <h2>{t("app.emptyDetailTitle")}</h2>
          <p>{t("app.emptyDetailText")}</p>
        </aside>
      )}
      {selectedPlant && (
        <PlantDetail
          plant={selectedPlant}
          products={products}
          settings={settings}
          rooms={rooms}
          onClose={() => openPlant(null)}
          onEdit={() => setPlantEditor(selectedPlant)}
          onAction={(kind, scheduled) =>
            setAction({ plant: selectedPlant, kind, scheduled })
          }
          onEditEvent={(event) =>
            setAction({ plant: selectedPlant, kind: event.kind, event })
          }
          onDelete={() =>
            setConfirm({
              title: t("trash.moveConfirm", { name: selectedPlant.name }),
              run: async () => {
                await run(
                  () =>
                    api(
                      `plants/${selectedPlant.id}?version=${selectedPlant._version}`,
                      { method: "DELETE" },
                    ),
                  t("trash.moved"),
                );
                openPlant(null);
              },
            })
          }
          onDeleteEvent={(id) =>
            setConfirm({
              title:
                "Eliminare questa registrazione? Le scadenze saranno ricalcolate.",
              run: async () => {
                await run(
                  () =>
                    api(
                      `plants/${selectedPlant.id}/events/${id}?version=${selectedPlant._version}`,
                      { method: "DELETE" },
                    ),
                  "Cura eliminata",
                );
              },
            })
          }
          run={run}
          busy={busy}
        />
      )}
      <nav className="bottom-tabs" aria-label={t("nav.main")}>
        {navigation.map((n) => (
          <button
            key={n.id}
            className={page === n.id ? "active" : ""}
            aria-current={page === n.id ? "page" : undefined}
            onClick={() => navigate(n.id)}
          >
            <span>
              <IOSIcon name={iosNavigation[n.id]} size={24} />
              {n.id === "care" && due.length > 0 && <b>{due.length}</b>}
            </span>
            <span className="bottom-tab-label">{t(n.labelKey)}</span>
          </button>
        ))}
      </nav>
      {plantEditor && (
        <PlantEditor
          plant={plantEditor === "new" ? undefined : plantEditor}
          seed={plantEditor === "new" ? plantSeed : undefined}
          settings={settings}
          products={products}
          rooms={rooms}
          busy={busy}
          onClose={() => {setPlantEditor(null);setPlantSeed(undefined)}}
          onSave={async (p) => {
            await run(async () => {
              const saved = await api<Plant>(
                plantEditor === "new"
                  ? "plants"
                  : `plants/${p.id}?version=${p._version}`,
                {
                  method: plantEditor === "new" ? "POST" : "PUT",
                  body: JSON.stringify(p),
                },
              );
              openPlant(saved.id);
            }, "Pianta salvata");
            setPlantEditor(null);setPlantSeed(undefined);
          }}
        />
      )}
      {productEditor && (
        <ProductEditor
          product={productEditor === "new" ? undefined : productEditor}
          busy={busy}
          onClose={() => setProductEditor(null)}
          onSave={async (p) => {
            await run(
              () =>
                api(
                  productEditor === "new"
                    ? "fertilizers"
                    : `fertilizers/${p.id}?version=${p._version}`,
                  {
                    method: productEditor === "new" ? "POST" : "PUT",
                    body: JSON.stringify(p),
                  },
                ),
              "Prodotto salvato",
            );
            setProductEditor(null);
          }}
        />
      )}
      {useProduct && (
        <ProductUseModal
          product={useProduct}
          plants={plants}
          busy={busy}
          onClose={() => setUseProduct(null)}
          onSave={async (data) => {
            const detail = [
              useProduct.name,
              useProduct.category ? categoryLabel(useProduct.category) : "",
              data.dose ? t("products.dose", { dose: data.dose }) : "",
              data.note,
            ]
              .filter(Boolean)
              .join(" · ");
            await run(
              () =>
                api(`plants/${data.plantID}/events`, {
                  method: "POST",
                  body: JSON.stringify({
                    kind:
                      useProduct.category === "Fertilizzante"
                        ? "fertilize"
                        : "treatment",
                    date: data.date,
                    note: detail,
                    productID: useProduct.id,
                  }),
                }),
              t("products.useRecorded"),
            );
          }}
        />
      )}
      {roundOpen && (
        <CareRound
          plants={plants}
          room={room}
          zone={settings?.timezone || "Europe/Rome"}
          onClose={() => setRoundOpen(false)}
          reload={reload}
        />
      )}
      {cycleProduct && (
        <TreatmentEditor
          plants={plants}
          products={products}
          initialProduct={cycleProduct}
          busy={busy}
          onClose={() => setCycleProduct(null)}
          onSave={async (plant, draft) => {
            await run(
              () =>
                api(`plants/${plant.id}/treatments?version=${plant._version}`, {
                  method: "POST",
                  body: JSON.stringify(draft),
                }),
              "Ciclo pianificato",
            );
            setCycleProduct(null);
          }}
        />
      )}
      {action && (
        <EventEditor
          action={action}
          busy={busy}
          onClose={() => setAction(null)}
          onSave={async (data) => {
            await run(
              () =>
                api(
                  `plants/${action.plant.id}/events${action.event ? `/${action.event.id}?version=${action.plant._version}` : ""}`,
                  {
                    method: action.event ? "PUT" : "POST",
                    body: JSON.stringify(data),
                  },
                ),
              "Cura registrata",
            );
            setAction(null);
          }}
        />
      )}
      {trashOpen && (
        <Modal title={t("trash.title")} onClose={() => setTrashOpen(false)}>
          <p className="muted small-text">{t("trash.hint", { days: 30 })}</p>
          {trashBusy ? (
            <p role="status" className="loading">
              <LoaderCircle className="spin" />
              {t("app.loading")}
            </p>
          ) : trashItems.length ? (
            <ul className="trash-list">
              {trashItems.map((item) => (
                <li key={item.id}>
                  {item.photoPath ? (
                    <img
                      src={photoURL(item.photoPath, true)}
                      alt=""
                      className="trash-photo"
                    />
                  ) : (
                    <span className="trash-photo placeholder" aria-hidden="true">
                      <Leaf size={18} />
                    </span>
                  )}
                  <div className="trash-info">
                    <strong>{item.name}</strong>
                    <small>
                      {item.room} ·{" "}
                      {item.daysLeft > 1
                        ? t("trash.expires", { days: item.daysLeft })
                        : item.daysLeft === 1
                          ? t("trash.expiresOne")
                          : t("trash.expiresToday")}
                    </small>
                  </div>
                  <button
                    className="button secondary"
                    disabled={busy}
                    onClick={() => void restoreTrash(item)}
                  >
                    <RotateCcw size={15} />
                    {t("trash.restore")}
                  </button>
                  <button
                    className="icon-button danger"
                    aria-label={t("trash.deleteAria", { name: item.name })}
                    disabled={busy}
                    onClick={() => purgeTrash(item)}
                  >
                    <Trash2 size={16} />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <div className="gentle-empty">
              <Trash2 size={26} />
              <div>
                <strong>{t("trash.empty")}</strong>
                <p>{t("trash.emptyText")}</p>
              </div>
            </div>
          )}
          {trashItems.length > 0 && (
            <div className="modal-actions">
              <button
                className="button destructive"
                disabled={busy}
                onClick={emptyTrash}
              >
                <Trash2 size={15} />
                {t("trash.emptyAction")}
              </button>
            </div>
          )}
        </Modal>
      )}
      {confirm && (
        <Modal title={t("common.confirmTitle")} onClose={() => setConfirm(null)}>
          <p>{confirm.title}</p>
          <div className="modal-actions">
            <button
              className="button secondary"
              onClick={() => setConfirm(null)}
            >
              {t("common.cancel")}
            </button>
            <button
              className="button destructive"
              disabled={busy}
              onClick={() => {
                void confirm
                  .run()
                  .then(() => setConfirm(null))
                  .catch(() => setConfirm(null));
              }}
            >
              {t("common.delete")}
            </button>
          </div>
        </Modal>
      )}
      <div role="status">
        {notice && <div className="toast"><CheckCircle2 size={19} aria-hidden="true" />{notice}</div>}
      </div>
    </div>
  );
}
function SwipeRow({
  open,
  onOpen,
  onClose,
  onDelete,
  deleteLabel,
  deleteAria,
  children,
}: {
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  onDelete: () => void;
  deleteLabel: string;
  deleteAria: string;
  children: React.ReactNode;
}) {
  const phone = usePhoneLayout();
  const [drag, setDrag] = useState<number | null>(null);
  const gesture = useRef({
    x: 0,
    y: 0,
    base: 0,
    active: false,
    moved: false,
    horizontal: false,
  });
  const width = 96;
  const offset = drag ?? (open ? -width : 0);
  const suppress = useRef(false);
  const down = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!phone || event.pointerType === "mouse") return;
    suppress.current = false;
    gesture.current = {
      x: event.clientX,
      y: event.clientY,
      base: open ? -width : 0,
      active: true,
      moved: false,
      horizontal: false,
    };
  };
  const move = (event: React.PointerEvent<HTMLDivElement>) => {
    const state = gesture.current;
    if (!state.active) return;
    const dx = event.clientX - state.x;
    const dy = event.clientY - state.y;
    if (!state.horizontal) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {
        state.active = false;
        setDrag(null);
        return;
      }
      if (Math.abs(dx) < 8) return;
      state.horizontal = true;
      state.moved = true;
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    setDrag(Math.max(-width, Math.min(0, state.base + dx)));
  };
  const up = () => {
    const state = gesture.current;
    if (!state.active) return;
    state.active = false;
    suppress.current = state.moved;
    const value = drag ?? (open ? -width : 0);
    setDrag(null);
    if (value < -width / 2) onOpen();
    else onClose();
  };
  const surfaceClick = (event: React.MouseEvent) => {
    if (suppress.current) {
      suppress.current = false;
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if (open) {
      event.preventDefault();
      event.stopPropagation();
      onClose();
    }
  };
  return (
    <div className={`plant-swipe${open ? " is-open" : ""}`}>
      <button
        type="button"
        className="plant-swipe-delete"
        aria-label={deleteAria}
        aria-hidden={!open}
        tabIndex={open ? 0 : -1}
        onClick={(event) => {
          event.stopPropagation();
          onDelete();
        }}
      >
        <Trash2 size={19} />
        {deleteLabel}
      </button>
      <div
        className="plant-swipe-surface"
        style={{
          transform: `translateX(${offset}px)`,
          transition: drag === null ? undefined : "none",
        }}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onClickCapture={surfaceClick}
      >
        {children}
      </div>
    </div>
  );
}
function PlantCard({
  plant,
  onClick,
  onWater,
  onEdit,
  onDelete,
}: {
  plant: Plant;
  onClick: () => void;
  onWater: (plant: Plant) => void;
  onEdit: (plant: Plant) => void;
  onDelete: (plant: Plant) => void;
}) {
  const { t } = useI18n();
  const { actionLabel, dueLabel } = useCareLabels();
  const next = plant._actions[0];
  const close = (target: EventTarget) =>
    target instanceof Element
      ? target.closest("details")?.removeAttribute("open")
      : undefined;
  return (
    <div className="plant-card">
      <button className="plant-card-main" onClick={onClick}>
        <div className="card-image">
          <Avatar plant={plant} large />
          <span className="room-tag">
            <MapPin size={11} />
            {plant.room}
          </span>
        </div>
        <div className="plant-card-body">
          <h3>{plant.name}</h3>
          <small>{plant.species || plant.category}</small>
          <span className="ios-card-room">
            <MapPin size={11} />
            {plant.room}
          </span>
          <div className="card-next">
            {next ? (
              <>
                <Droplets size={14} />
                <span>{actionLabel(next)}</span>
                <b className={next.daysUntil < 0 ? "danger" : ""}>
                  {dueLabel(next.daysUntil)}
                </b>
              </>
            ) : (
              <span>{t("care.noneScheduled")}</span>
            )}
          </div>
        </div>
      </button>
      <details className="plant-card-menu">
        <summary aria-label={t("plants.actionsAria", { name: plant.name })}>
          <IOSIcon name="ellipsis" size={18} />
        </summary>
        <div>
          <button
            type="button"
            onClick={(e) => {
              close(e.currentTarget);
              onWater(plant);
            }}
          >
            <Droplets size={15} />
            {t("plants.actionWater")}
          </button>
          <button
            type="button"
            onClick={(e) => {
              close(e.currentTarget);
              onEdit(plant);
            }}
          >
            <Pencil size={15} />
            {t("plants.actionEdit")}
          </button>
          <button
            type="button"
            className="danger"
            onClick={(e) => {
              close(e.currentTarget);
              onDelete(plant);
            }}
          >
            <Trash2 size={15} />
            {t("plants.actionTrash")}
          </button>
        </div>
      </details>
    </div>
  );
}
function HomeCareRow({
  action,
  plant,
  onOpen,
  onAction,
}: {
  action: Action;
  plant: Plant;
  onOpen: () => void;
  onAction: () => void;
}) {
  const { t } = useI18n();
  const iconName = careIconName(action.kind);
  return (
    <article className="home-care-row">
      <button className="home-care-identity" onClick={onOpen}>
        <Avatar plant={plant} />
        <span>
          <strong>{plant.name}</strong>
          <small>{plant.species || plant.category}</small>
        </span>
      </button>
      <button
        className={`home-care-action ${action.kind === "Annaffia" ? "water" : ""}`}
        aria-label={`${action.kind}: ${plant.name}`}
        onClick={onAction}
      >
        <IOSIcon name={iconName} size={22} />
      </button>
    </article>
  );
}

function EmptyCollection({
  onAdd,
  onImport,
}: {
  onAdd: () => void;
  onImport: () => void;
}) {
  const { t } = useI18n();
  return (
    <section className="empty-collection">
      <div className="empty-leaf">
        <Sprout size={34} />
      </div>
      <h2>{t("empty.title")}</h2>
      <p>
        {t("empty.text1")}
        <br />
        {t("empty.text2")}
      </p>
      <div className="button-row">
        <button className="button primary" onClick={onAdd}>
          <Plus size={17} />
          {t("empty.firstPlant")}
        </button>
        <button className="button secondary" onClick={onImport}>
          {t("empty.import")}
        </button>
      </div>
    </section>
  );
}
function ProductThumb({ product }: { product: Product }) {
  const src = photoURL(product.photoPath);
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  return (
    <span className="fertilizer-thumb">
      {src && !failed ? (
        <img
          src={photoURL(product.photoPath, true)}
          alt=""
          onError={() => setFailed(true)}
        />
      ) : (
        <FlaskConical size={20} />
      )}
    </span>
  );
}
function PlantEditor({
  plant,
  seed,
  settings,
  products,
  rooms,
  busy,
  onClose,
  onSave,
}: {
  plant?: Plant;
  seed?: PlantSeed;
  settings?: Settings;
  products: Product[];
  rooms: string[];
  busy: boolean;
  onClose: () => void;
  onSave: (p: Plant) => Promise<void>;
}) {
  const { t } = useI18n();
  const { categoryLabel, lightLabel, potLabel, planModeLabel, placementLabel } = useDomainLabels();
  const { categoryLabel: productCategoryLabel } = useProductLabels();
  const { kindLabel } = useCareLabels();
  const phone = usePhoneLayout();
  const [draft, setDraft] = useState<Plant>(() =>
    plant
      ? { ...plant }
      : {
          id: uid(),
          name: "",
          species: "",
          room: "Casa",
          category: "Tropicale",
          light: "Luce indiretta",
          wateringInterval: 7,
          fertilizingInterval: null,
          acquiredOn: todayISO(),
          lastWatered: todayISO(),
          notes: "",
          history: [],
          carePlanMode: "Manuale",
          heightCM: 30,
          potMaterial: "Terracotta",
          potDiameterCM: 18,
          potHasDrainage: true,
          plantingMethod: "In vaso",
          careFrequencyPreference: "Normale",
          fertilizerType: "",
          _version: 0,
          _schedule: [],
          _actions: [],
          _treatments: [],
          ...seed?.draft,
        },
  );
  const [placement, setPlacement] = useState(
    plant?.adaptivePlan?.placement || "Interno luminoso",
  );
  const container = plant?.setup?.container;
  const substrate = plant?.setup?.substrate;
  const [drainageQuality, setDrainageQuality] = useState<DrainageQuality>(
    container?.drainageQuality || "unknown",
  );
  const [potHeight, setPotHeight] = useState(container?.heightCM ?? 0);
  const [potVolume, setPotVolume] = useState(container?.volumeLiters ?? 0);
  const [hasCachepot, setHasCachepot] = useState(container?.hasCachepot === true);
  const [hasSaucer, setHasSaucer] = useState(container?.hasSaucer === true);
  const [substrateName, setSubstrateName] = useState(substrate?.displayName || "");
  const [retention, setRetention] = useState<PropertyLevel>(
    substrate?.properties?.waterRetention || "unknown",
  );
  const [substrateDrainage, setSubstrateDrainage] = useState<PropertyLevel>(
    substrate?.properties?.drainage || "unknown",
  );
  const [aeration, setAeration] = useState<PropertyLevel>(
    substrate?.properties?.aeration || "unknown",
  );
  const [error, setError] = useState(""),
    [uploading, setUploading] = useState(false);
  const [photoFile, setPhotoFile] = useState<File | undefined>(seed?.file);
  const [identifying, setIdentifying] = useState(false);
  const [identifyError, setIdentifyError] = useState("");
  const [candidates, setCandidates] = useState<
    Array<{
      scientificName: string;
      commonName: string;
      family?: string;
      score: number;
      category?: string;
    }>
  >();
  const [seedPhoto,setSeedPhoto]=useState("");
  useEffect(()=>{if(!seed?.file)return;const url=URL.createObjectURL(seed.file);setSeedPhoto(url);return()=>URL.revokeObjectURL(url)},[seed?.file]);
  const hasPhoto = Boolean(photoFile || draft.photoPath || seedPhoto || seed?.file);
  const set = (key: string, value: unknown) =>
    setDraft((d) => ({ ...d, [key]: value }));
  const upload = async (file?: File) => {
    if (!file) return;
    setPhotoFile(file);
    setUploading(true);
    try {
      set("photoPath", await uploadPhoto(file));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setUploading(false);
    }
  };
  const identifyPhoto = async () => {
    setIdentifying(true);
    setIdentifyError("");
    setCandidates(undefined);
    try {
      let file = photoFile || seed?.file;
      if (!file && draft.photoPath) {
        const source = photoURL(draft.photoPath);
        if (!source) throw new Error(t("plantEditor.identifyNoPhoto"));
        const response = await fetch(source);
        if (!response.ok) throw new Error(t("plantEditor.identifyNoPhoto"));
        const blob = await response.blob();
        file = new File([blob], "plant.jpg", {
          type: blob.type || "image/jpeg",
        });
      }
      if (!file) throw new Error(t("plantEditor.identifyNoPhoto"));
      const form = new FormData();
      form.append("file", file);
      form.append("organ", "leaf");
      form.append("consent", "true");
      const result = await api<{
        candidates: Array<{
          scientificName: string;
          commonName: string;
          family?: string;
          score: number;
          category?: string;
        }>;
      }>("identify", { method: "POST", body: form });
      setCandidates(result.candidates);
      if (!draft.photoPath) await upload(file);
    } catch (e) {
      setIdentifyError((e as Error).message);
    } finally {
      setIdentifying(false);
    }
  };
  const applyCandidate = (candidate: {
    scientificName: string;
    commonName: string;
    family?: string;
    score: number;
    category?: string;
  }) => {
    setDraft((current) => ({
      ...current,
      name: current.name.trim()
        ? current.name
        : candidate.commonName.slice(0, 200),
      species: candidate.scientificName,
      family: candidate.family || current.family,
      category: (candidate.category as Plant["category"]) || current.category,
      notes: current.notes.trim()
        ? current.notes
        : t("plantEditor.identifyNote", {
            percent: Math.round(candidate.score * 100),
          }),
    }));
    setCandidates(undefined);
    setIdentifyError("");
  };
  const chooseFertilizer = (product?: Product) => {
    setDraft((current) => ({
      ...current,
      fertilizerProductID: product?.id ?? null,
      fertilizerType: product?.name ?? null,
      fertilizerDose: product ? current.fertilizerDose || "Dose intera" : "",
    }));
  };
  const fertilizerProducts = products.filter(
    (p) =>
      p.id === draft.fertilizerProductID ||
      !p.category ||
      ["Fertilizzante", "Biostimolante", "Ammendante", "Radicante"].includes(
        p.category,
      ),
  );
  const inputDate = (value: string) =>
    new Date(value).toLocaleDateString("en-CA");
  const buildSetup = (value: Plant): PlantSetup => {
    const hasSubstrate =
      substrateName.trim() !== "" ||
      retention !== "unknown" ||
      substrateDrainage !== "unknown" ||
      aeration !== "unknown";
    return {
      container:
        value.plantingMethod === "In piena terra"
          ? null
          : {
              material: value.potMaterial || null,
              diameterCM: value.potDiameterCM ?? null,
              heightCM: potHeight > 0 ? potHeight : null,
              volumeLiters: potVolume > 0 ? potVolume : null,
              drainageHoles: value.potHasDrainage ?? null,
              drainageQuality,
              hasCachepot,
              hasSaucer,
            },
      substrate: hasSubstrate
        ? {
            displayName: substrateName.trim() || null,
            commercialProductName: substrate?.commercialProductName || null,
            components: substrate?.components || [],
            properties: {
              organicContent: substrate?.properties?.organicContent || "unknown",
              compactionRisk: substrate?.properties?.compactionRisk || "unknown",
              pH: substrate?.properties?.pH ?? null,
              ecMicrosiemensPerCM:
                substrate?.properties?.ecMicrosiemensPerCM ?? null,
              waterRetention: retention,
              drainage: substrateDrainage,
              aeration,
            },
            propertyConfidence: 1,
            propertySource: "manualOverride",
          }
        : null,
      recordedAt: new Date().toISOString(),
      modelVersion: 1,
    };
  };
  const frequencies = [
    { value: "Molto frequente", multiplier: 0.7, key: "plantEditor.freq.veryFrequent" },
    { value: "Frequente", multiplier: 0.85, key: "plantEditor.freq.frequent" },
    { value: "Normale", multiplier: 1, key: "plantEditor.freq.normal" },
    { value: "Diradata", multiplier: 1.15, key: "plantEditor.freq.spaced" },
    { value: "Molto diradata", multiplier: 1.3, key: "plantEditor.freq.verySpaced" },
  ] as const;
  const changeFrequency = (value: string) => {
    const from =
      frequencies.find((f) => f.value === (draft.careFrequencyPreference || "Normale")) ??
      frequencies[2];
    const to = frequencies.find((f) => f.value === value) ?? frequencies[2];
    const scaled = (days: number, min: number, max: number) =>
      Math.min(max, Math.max(min, Math.round((days / from.multiplier) * to.multiplier)));
    setDraft((current) => ({
      ...current,
      careFrequencyPreference: value,
      wateringInterval: current.wateringInterval
        ? scaled(current.wateringInterval, 1, 120)
        : current.wateringInterval,
      fertilizingInterval: current.fertilizingInterval
        ? scaled(current.fertilizingInterval, 7, 365)
        : current.fertilizingInterval,
    }));
  };
  return (
    <Modal
      title={plant ? t("plantEditor.editTitle") : t("plantEditor.newTitle")}
      onClose={onClose}
    >
      <form
        className="plant-editor-form"
        noValidate
        onSubmit={async(e) => {
          e.preventDefault();
          const form = e.currentTarget;
          if (!form.checkValidity()) {
            const invalid = form.querySelector<HTMLElement>(":invalid");
            if (invalid) {
              const group = invalid.closest("details");
              if (group) group.open = true;
              invalid.scrollIntoView({ block: "center" });
              requestAnimationFrame(() => {
                invalid.focus({ preventScroll: true });
                (invalid as HTMLInputElement).reportValidity();
              });
            }
            return;
          }
          setError("");setUploading(true);
          try{let value=draft;const linkedFertilizer=products.find(p=>p.id===value.fertilizerProductID);if(linkedFertilizer){value={...value,fertilizerType:linkedFertilizer.name,fertilizerDose:value.fertilizerDose||"Dose intera"}}if(seed?.file&&!draft.photoPath){const form=new FormData();form.append("file",seed.file);const photo=await api<{path:string}>("photos",{method:"POST",body:form});value={...value,photoPath:photo.path};setDraft(value)}if(value.carePlanMode==="Intelligente"){value={...value,adaptivePlan:{...(value.adaptivePlan||{}),placement}} as Plant}await onSave({...value,setup:buildSetup(value)})}catch(e){setError((e as Error).message)}finally{setUploading(false)}
        }}
      >
        <p className="editor-subtitle">{t("plantEditor.subtitle")}</p>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <section className="editor-section">
          <h3>{t("plantEditor.photo")}</h3>
          <label className="photo-upload">
            {(photoURL(draft.photoPath) || seedPhoto) ? (
              <img
                src={photoURL(draft.photoPath, true) || seedPhoto}
                alt={t("plantEditor.photoAlt")}
              />
            ) : (
              <Camera size={28} />
            )}
            <span>
              {uploading
                ? t("common.loading")
                : photoURL(draft.photoPath) || seedPhoto
                  ? t("plantEditor.changePhoto")
                  : t("plantEditor.choosePhoto")}
              <small>{t("plantEditor.photoFormats")}</small>
            </span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={uploading}
              onChange={(e) => void upload(e.target.files?.[0])}
            />
          </label>
          {seed && <p className="muted small-text">{t("plantEditor.seedHint")}</p>}
          <div className="editor-recognition">
            <div className="editor-recognition-head">
              <span className="editor-recognition-icon">
                <Sparkles size={18} />
              </span>
              <div>
                <strong>{t("plantEditor.identifyTitle")}</strong>
                <small>{t("plantEditor.identifyHint")}</small>
              </div>
            </div>
            <button
              type="button"
              className={`button ${hasPhoto ? "primary" : "secondary"}`}
              aria-busy={identifying}
              disabled={
                identifying ||
                uploading ||
                !settings?.services?.plantnet ||
                !hasPhoto
              }
              onClick={() => void identifyPhoto()}
            >
              {identifying ? (
                <LoaderCircle size={17} className="spin" />
              ) : (
                <Sparkles size={17} />
              )}
              {identifying
                ? t("plantEditor.identifyBusy")
                : t("plantEditor.identifyButton")}
            </button>
            {!settings?.services?.plantnet && (
              <p className="muted small-text">
                {t("plantEditor.identifyUnavailable")}
              </p>
            )}
            {identifyError && (
              <p className="form-error" role="alert">
                {identifyError}
              </p>
            )}
            {candidates && (
              <div className="editor-candidates" aria-live="polite">
                <strong>{t("plantEditor.identifyResults")}</strong>
                {!candidates.length && (
                  <p className="muted small-text">
                    {t("plantEditor.identifyEmpty")}
                  </p>
                )}
                {candidates.map((candidate) => (
                  <div
                    className="editor-candidate"
                    key={candidate.scientificName}
                  >
                    <span>
                      <strong>{candidate.commonName}</strong>
                      <em>{candidate.scientificName}</em>
                      <small>{candidate.family}</small>
                    </span>
                    <b>{Math.round(candidate.score * 100)}%</b>
                    <button
                      type="button"
                      className="button secondary"
                      onClick={() => applyCandidate(candidate)}
                    >
                      {t("plantEditor.identifyUse")}
                    </button>
                  </div>
                ))}
                <p className="muted small-text">
                  {t("plantEditor.identifyDisclaimer")}
                </p>
              </div>
            )}
          </div>
        </section>

        <section className="editor-section editor-essentials">
          <h3>{t("plantEditor.identity")}</h3>
          <div className="form-grid two-col">
            <label className="full">
              {t("plantEditor.name")}
              <input
                autoFocus={!phone}
                required
                pattern={".*\\S.*"}
                maxLength={200}
                value={draft.name}
                placeholder={t("plantEditor.namePlaceholder")}
                onChange={(e) => set("name", e.target.value)}
              />
            </label>
            <label className="full">
              {t("plantEditor.species")}
              <input
                value={draft.species}
                maxLength={300}
                placeholder={t("plantEditor.speciesPlaceholder")}
                onChange={(e) => set("species", e.target.value)}
              />
            </label>
            <label>
              {t("plantEditor.family")}
              <input
                value={draft.family || ""}
                maxLength={300}
                onChange={(e) => set("family", e.target.value)}
                placeholder={t("plantEditor.familyPlaceholder")}
              />
            </label>
            <label>
              {t("plantEditor.category")}
              <select
                value={draft.category}
                onChange={(e) => set("category", e.target.value)}
              >
                {categories.map((c) => (
                  <option key={c} value={c}>{categoryLabel(c)}</option>
                ))}
              </select>
            </label>
            <label>
              {t("plantEditor.room")}
              <input
                required
                list="rooms"
                maxLength={200}
                value={draft.room}
                onChange={(e) => set("room", e.target.value)}
              />
              <datalist id="rooms">
                {rooms.map((r) => (
                  <option key={r} value={r} />
                ))}
              </datalist>
            </label>
            <label>
              {t("plantEditor.exposure")}
              <select
                value={draft.light}
                onChange={(e) => set("light", e.target.value)}
              >
                {[
                  "Luce bassa",
                  "Luce indiretta",
                  "Luce intensa",
                  "Sole diretto",
                ].map((l) => (
                  <option key={l} value={l}>{lightLabel(l)}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="form-grid two-col editor-essentials-care">
            <label>
              {t("plantEditor.plan")}
              <select
                value={draft.carePlanMode || "Manuale"}
                onChange={(e) => set("carePlanMode", e.target.value)}
              >
                <option value="Manuale">{t("detail.planMode.manual")}</option>
                <option value="Intelligente">{t("detail.planMode.smart")}</option>
                <option value="AI">{t("detail.planMode.ai")}</option>
              </select>
            </label>
            <label>
              {t("plantEditor.watering")}
              <input
                type="number"
                min={1}
                max={120}
                required
                value={draft.wateringInterval}
                onChange={(e) => set("wateringInterval", Number(e.target.value))}
              />
            </label>
            <label className="full">
              {t("plantEditor.lastWatered")}
              <input
                type="date"
                required
                value={inputDate(draft.lastWatered)}
                onChange={(e) => {
                  if (e.target.value)
                    set(
                      "lastWatered",
                      new Date(e.target.value + "T12:00:00").toISOString(),
                    );
                }}
              />
            </label>
          </div>
          <p className="muted small-text editor-essentials-hint">
            {t("plantEditor.essentialsHint")}
          </p>
        </section>

        <div className="editor-details">
          <p className="editor-details-heading">
            {t("plantEditor.moreDetails")}
          </p>

          <details className="editor-disclosure">
            <summary>
              <span>{t("plantEditor.details.positionProfile")}</span>
              <em>
                {placementLabel(placement)}
                {draft.heightCM ? ` · ${draft.heightCM} cm` : ""}
              </em>
            </summary>
            <div className="editor-disclosure-body">
              <div className="form-grid two-col">
                <label>
                  {t("plantEditor.placement")}
                  <select
                    value={placement}
                    onChange={(e) => setPlacement(e.target.value)}
                  >
                    {placements.map((p) => (
                      <option key={p} value={p}>{placementLabel(p)}</option>
                    ))}
                  </select>
                </label>
                <label>
                  {t("plantEditor.height")}
                  <input
                    type="number"
                    min={0}
                    max={10000}
                    step={1}
                    value={draft.heightCM ?? ""}
                    onChange={(e) =>
                      set("heightCM", e.target.value ? Number(e.target.value) : null)
                    }
                  />
                </label>
                <label className="full">
                  {t("plantEditor.plantingMethod")}
                  <select
                    value={draft.plantingMethod || "In vaso"}
                    onChange={(e) => set("plantingMethod", e.target.value)}
                  >
                    <option value="In vaso">{t("plantEditor.method.pot")}</option>
                    <option value="In piena terra">{t("plantEditor.method.ground")}</option>
                    <option value="Idroponica">{t("plantEditor.method.hydroponic")}</option>
                  </select>
                </label>
              </div>
            </div>
          </details>

          <details className="editor-disclosure">
            <summary>
              <span>{t("plantEditor.potSubstrate")}</span>
              <em>
                {draft.potMaterial
                  ? potLabel(draft.potMaterial)
                  : t("plantEditor.notIndicated")}
                {draft.potDiameterCM ? ` · ${draft.potDiameterCM} cm` : ""}
              </em>
            </summary>
            <div className="editor-disclosure-body">
              <div className="form-grid two-col">
                <label>
                  {t("plantEditor.potMaterial")}
                  <select
                    value={draft.potMaterial || ""}
                    onChange={(e) => set("potMaterial", e.target.value || null)}
                  >
                    <option value="">{t("plantEditor.notIndicated")}</option>
                    {[
                      "Plastica",
                      "Terracotta",
                      "Ceramica",
                      "Ceramica smaltata",
                      "Ceramica non smaltata",
                      "Tessuto",
                      "Auto-irrigante",
                      "Altro",
                    ].map((m) => (
                      <option key={m} value={m}>{potLabel(m)}</option>
                    ))}
                  </select>
                </label>
                <label>
                  {t("plantEditor.potDiameter")}
                  <input
                    type="number"
                    min={1}
                    max={500}
                    value={draft.potDiameterCM ?? ""}
                    onChange={(e) =>
                      set("potDiameterCM", e.target.value ? Number(e.target.value) : null)
                    }
                  />
                </label>
                <label>
                  {t("plantEditor.potHeight")}
                  <input
                    type="number"
                    min={0}
                    max={500}
                    value={potHeight || ""}
                    onChange={(e) => setPotHeight(Number(e.target.value) || 0)}
                  />
                </label>
                <label>
                  {t("plantEditor.potVolume")}
                  <input
                    type="number"
                    min={0}
                    max={2000}
                    value={potVolume || ""}
                    onChange={(e) => setPotVolume(Number(e.target.value) || 0)}
                  />
                </label>
                <label className="full">
                  {t("plantEditor.drainageQuality")}
                  <select
                    value={drainageQuality}
                    onChange={(e) => setDrainageQuality(e.target.value as DrainageQuality)}
                  >
                    <option value="unknown">{t("plantEditor.drainage.unknown")}</option>
                    <option value="poor">{t("plantEditor.drainage.poor")}</option>
                    <option value="moderate">{t("plantEditor.drainage.moderate")}</option>
                    <option value="good">{t("plantEditor.drainage.good")}</option>
                    <option value="excellent">{t("plantEditor.drainage.excellent")}</option>
                  </select>
                </label>
              </div>
              <div className="editor-switches">
                <label className="check-label">
                  <input
                    type="checkbox"
                    checked={draft.potHasDrainage === true}
                    onChange={(e) => set("potHasDrainage", e.target.checked)}
                  />
                  {t("plantEditor.drainage")}
                </label>
                <label className="check-label">
                  <input type="checkbox" checked={hasCachepot} onChange={(e) => setHasCachepot(e.target.checked)} />
                  {t("plantEditor.cachepot")}
                </label>
                <label className="check-label">
                  <input type="checkbox" checked={hasSaucer} onChange={(e) => setHasSaucer(e.target.checked)} />
                  {t("plantEditor.saucer")}
                </label>
              </div>
              <div className="form-grid two-col">
                <label className="full">
                  {t("plantEditor.substrate")}
                  <input
                    value={substrateName}
                    onChange={(e) => setSubstrateName(e.target.value)}
                    placeholder={t("plantEditor.substratePlaceholder")}
                  />
                </label>
                {[
                  ["retention", "plantEditor.substrateRetention", retention, setRetention],
                  ["drainage", "plantEditor.substrateDrainage", substrateDrainage, setSubstrateDrainage],
                  ["aeration", "plantEditor.substrateAeration", aeration, setAeration],
                ].map(([id, key, value, setter]) => (
                  <label key={id as string}>
                    {t(key as never)}
                    <select
                      value={value as string}
                      onChange={(e) => (setter as (v: PropertyLevel) => void)(e.target.value as PropertyLevel)}
                    >
                      <option value="unknown">{t("plantEditor.level.unknown")}</option>
                      <option value="veryLow">{t("plantEditor.level.veryLow")}</option>
                      <option value="low">{t("plantEditor.level.low")}</option>
                      <option value="moderate">{t("plantEditor.level.moderate")}</option>
                      <option value="high">{t("plantEditor.level.high")}</option>
                      <option value="veryHigh">{t("plantEditor.level.veryHigh")}</option>
                    </select>
                  </label>
                ))}
              </div>
              <p className="muted small-text">{t("plantEditor.substrateHint")}</p>
            </div>
          </details>

          <details className="editor-disclosure">
            <summary>
              <span>{t("plantEditor.details.care")}</span>
              <em>
                {t("plantEditor.summaryWater", {
                  days: draft.wateringInterval,
                })}
                {" · "}
                {draft.fertilizingInterval
                  ? t("plantEditor.summaryFertilizer", {
                      days: draft.fertilizingInterval,
                    })
                  : t("plantEditor.summaryNoFertilizer")}
              </em>
            </summary>
            <div className="editor-disclosure-body">
              <div className="form-grid two-col">
                <label className="full">
                  {t("plantEditor.frequency")}
                  <select
                    value={draft.careFrequencyPreference || "Normale"}
                    onChange={(e) => changeFrequency(e.target.value)}
                  >
                    {frequencies.map((f) => (
                      <option key={f.value} value={f.value}>{t(f.key)}</option>
                    ))}
                  </select>
                </label>
                <label>
                  {t("plantEditor.fertilizing")}
                  <input
                    type="number"
                    min={1}
                    max={365}
                    placeholder={t("plantEditor.notScheduled")}
                    value={draft.fertilizingInterval ?? ""}
                    onChange={(e) =>
                      set(
                        "fertilizingInterval",
                        e.target.value ? Number(e.target.value) : null,
                      )
                    }
                  />
                </label>
                <label>
                  {t("plantEditor.lastFertilized")}
                  <input
                    type="date"
                    value={draft.lastFertilized ? inputDate(draft.lastFertilized) : ""}
                    onChange={(e) =>
                      set(
                        "lastFertilized",
                        e.target.value
                          ? new Date(e.target.value + "T12:00:00").toISOString()
                          : null,
                      )
                    }
                  />
                </label>
                <div className="fertilizer-picker full">
                  <div className="fertilizer-picker-head">
                    <strong>{t("plantEditor.fertilizerPickTitle")}</strong>
                    <small>{t("plantEditor.fertilizerPickHint")}</small>
                  </div>
                  <div
                    className="fertilizer-options"
                    role="radiogroup"
                    aria-label={t("plantEditor.fertilizerPickTitle")}
                  >
                    <label
                      className={`fertilizer-option${!draft.fertilizerProductID ? " selected" : ""}`}
                    >
                      <input
                        type="radio"
                        name="fertilizer-product"
                        value=""
                        checked={!draft.fertilizerProductID}
                        onChange={() => chooseFertilizer(undefined)}
                      />
                      <span className="fertilizer-thumb empty">
                        <Leaf size={20} />
                      </span>
                      <span className="fertilizer-copy">
                        <strong>{t("plantEditor.fertilizerNone")}</strong>
                        <small>{t("plantEditor.fertilizerNoneHint")}</small>
                      </span>
                      <Check size={17} className="fertilizer-check" />
                    </label>
                    {fertilizerProducts.map((p) => (
                      <label
                        key={p.id}
                        className={`fertilizer-option${draft.fertilizerProductID === p.id ? " selected" : ""}`}
                      >
                        <input
                          type="radio"
                          name="fertilizer-product"
                          value={p.id}
                          checked={draft.fertilizerProductID === p.id}
                          onChange={() => chooseFertilizer(p)}
                        />
                        <ProductThumb product={p} />
                        <span className="fertilizer-copy">
                          <strong>{p.name}</strong>
                          <small>
                            {[
                              p.brand,
                              p.category ? productCategoryLabel(p.category) : "",
                              p.form,
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </small>
                        </span>
                        <Check size={17} className="fertilizer-check" />
                      </label>
                    ))}
                  </div>
                  {!fertilizerProducts.length && (
                    <p className="muted small-text">
                      {t("plantEditor.fertilizerEmpty")}
                    </p>
                  )}
                  {draft.fertilizerProductID && (
                    <label>
                      {t("plantEditor.fertilizerDose")}
                      <select
                        value={draft.fertilizerDose || "Dose intera"}
                        onChange={(e) => set("fertilizerDose", e.target.value)}
                      >
                        <option value="Dose intera">{t("plantEditor.dose.full")}</option>
                        <option value="¾ di dose">{t("plantEditor.dose.threeQuarters")}</option>
                        <option value="½ dose">{t("plantEditor.dose.half")}</option>
                        <option value="⅓ di dose">{t("plantEditor.dose.third")}</option>
                        <option value="¼ di dose">{t("plantEditor.dose.quarter")}</option>
                      </select>
                    </label>
                  )}
                </div>
              </div>
              <p className="muted small-text">
                {draft.carePlanMode === "Intelligente"
                  ? t("plantEditor.smartHint")
                  : draft.carePlanMode === "AI"
                    ? t("plantEditor.aiHint")
                    : t("plantEditor.smartUnavailable")}
              </p>
            </div>
          </details>

          <details className="editor-disclosure">
            <summary>
              <span>{t("plantEditor.activities")}</span>
              <em>
                {(() => {
                  const keys = [
                    "rotationInterval",
                    "inspectionInterval",
                    "progressInterval",
                    "pruningInterval",
                    "repottingInterval",
                  ];
                  const active = keys.filter(
                    (key) =>
                      (draft as unknown as Record<string, number | null>)[key] != null,
                  ).length;
                  return active
                    ? t("plantEditor.summaryActivities", { count: active })
                    : t("plantEditor.summaryNoActivities");
                })()}
              </em>
            </summary>
            <div className="editor-disclosure-body">
              <div className="form-grid two-col">
                {[
                  ["rotationInterval", "Rotazione", 7],
                  ["inspectionInterval", "Controllo salute", 7],
                  ["progressInterval", "Diario di crescita", 30],
                  ["pruningInterval", "Potatura", 90],
                  ["repottingInterval", "Rinvaso", 365],
                ].map(([key, label, fallback]) => {
                  const value = (draft as unknown as Record<string, number | null>)[key as string];
                  return (
                    <div key={key as string} className="activity-field">
                      <label className="check-label">
                        <input
                          type="checkbox"
                          checked={value != null}
                          onChange={(e) => set(key as string, e.target.checked ? fallback : null)}
                        />
                        {kindLabel(label as string)}
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={3650}
                        aria-label={`${kindLabel(label as string)} · ${t("plantEditor.everyDays")}`}
                        disabled={value == null}
                        value={value ?? ""}
                        onChange={(e) =>
                          set(key as string, e.target.value ? Number(e.target.value) : null)
                        }
                      />
                    </div>
                  );
                })}
              </div>
              <p className="muted small-text">{t("plantEditor.activitiesHint")}</p>
            </div>
          </details>

          <details className="editor-disclosure">
            <summary>
              <span>{t("plantEditor.otherInfo")}</span>
              <em>
                {draft.notes.trim()
                  ? draft.notes.trim()
                  : t("plantEditor.summaryAcquired", {
                      date: new Date(draft.acquiredOn).toLocaleDateString(
                        undefined,
                        { day: "numeric", month: "short", year: "numeric" },
                      ),
                    })}
              </em>
            </summary>
            <div className="editor-disclosure-body">
              <div className="form-grid two-col">
                <label className="full">
                  {t("plantEditor.acquired")}
                  <input
                    type="date"
                    required
                    value={inputDate(draft.acquiredOn)}
                    onChange={(e) => {
                      if (e.target.value)
                        set(
                          "acquiredOn",
                          new Date(e.target.value + "T12:00:00").toISOString(),
                        );
                    }}
                  />
                </label>
                <label className="full">
                  {t("event.note")}
                  <textarea
                    rows={3}
                    maxLength={20000}
                    value={draft.notes}
                    onChange={(e) => set("notes", e.target.value)}
                    placeholder={t("plantEditor.notesPlaceholder")}
                  />
                </label>
              </div>
            </div>
          </details>
        </div>

        <div className="modal-actions editor-actions">
          <button type="button" className="button secondary" onClick={onClose}>
            {t("common.cancel")}
          </button>
          <button className="button primary" type="submit" disabled={busy || uploading}>
            {busy ? <LoaderCircle className="spin" size={16} /> : <Check size={16} />}
            {t("plantEditor.save")}
          </button>
        </div>
      </form>
    </Modal>
  );
}
function ProductUseModal({
  product,
  plants,
  busy,
  onClose,
  onSave,
}: {
  product: Product;
  plants: Plant[];
  busy: boolean;
  onClose: () => void;
  onSave: (data: {
    plantID: string;
    date: string;
    dose: string;
    note: string;
  }) => Promise<void>;
}) {
  const { t } = useI18n();
  const localDate = (d: Date) =>
    new Date(d.getTime() - d.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);
  const [plantID, setPlantID] = useState("");
  const [date, setDate] = useState(() => localDate(new Date()));
  const [dose, setDose] = useState(product.dosage || "");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  return (
    <Modal title={t("products.useTitle")} onClose={onClose}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!plantID) return;
          setError("");
          setSaving(true);
          try {
            await onSave({
              plantID,
              date: new Date(date).toISOString(),
              dose: dose.trim(),
              note: note.trim(),
            });
            onClose();
          } catch (e) {
            setError((e as Error).message);
          } finally {
            setSaving(false);
          }
        }}
      >
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <p className="muted small-text">{product.name}</p>
        <label>
          {t("products.usePlant")}
          <select
            required
            value={plantID}
            onChange={(e) => setPlantID(e.target.value)}
          >
            <option value="">{t("products.usePlantPlaceholder")}</option>
            {[...plants]
              .sort((a, b) => a.name.localeCompare(b.name))
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} · {p.room}
                </option>
              ))}
          </select>
        </label>
        <label>
          {t("products.useDate")}
          <input
            required
            type="datetime-local"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </label>
        <label>
          {t("products.useDose")}
          <input
            value={dose}
            onChange={(e) => setDose(e.target.value)}
            placeholder={product.dosage || t("products.useDosePlaceholder")}
          />
        </label>
        <label>
          {t("products.useNotes")}
          <textarea
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </label>
        <div className="modal-actions">
          <button type="button" className="button secondary" onClick={onClose}>
            {t("common.cancel")}
          </button>
          <button
            className="button primary"
            disabled={!plantID || busy || saving}
          >
            {t("products.useConfirm")}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function ProductEditor({
  product,
  busy,
  onClose,
  onSave,
}: {
  product?: Product;
  busy: boolean;
  onClose: () => void;
  onSave: (p: Product) => Promise<void>;
}) {
  const { t } = useI18n();
  const { categoryLabel, formLabel } = useProductLabels();
  const phone = usePhoneLayout();
  const [p, set] = useState<Product>(
    product || {
      id: uid(),
      name: "",
      brand: "",
      notes: "",
      form: "Liquido",
      category: "Fertilizzante",
      dosage: "",
      applicationMethod: "",
      _version: 0,
    },
  );
  const [error, setError] = useState(""),[uploading,setUploading]=useState(false);
  const upload=async(file?:File)=>{if(!file)return;setUploading(true);setError("");try{const path=await uploadPhoto(file);set(p=>({...p,photoPath:path}))}catch(e){setError((e as Error).message)}finally{setUploading(false)}};
  return (
    <Modal
      title={product ? t("product.editTitle") : t("product.newTitle")}
      onClose={onClose}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void onSave(p).catch((e) => setError(e.message));
        }}
      >
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <label className="photo-upload product-photo-upload">
          {photoURL(p.photoPath)?<img src={photoURL(p.photoPath,true)} alt={t("product.photoAlt")}/>:<Camera size={28}/>}
          <span>{uploading?t("common.loading"):t("product.photo")}<small>{t("product.photoFormats")}</small></span>
          <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy||uploading} onChange={e=>void upload(e.target.files?.[0])}/>
        </label>
        <label>
          {t("product.name")}
          <input
            autoFocus={!phone}
            required
            value={p.name}
            onChange={(e) => set({ ...p, name: e.target.value })}
          />
        </label>
        <label>
          {t("product.brand")}
          <input
            value={p.brand}
            onChange={(e) => set({ ...p, brand: e.target.value })}
          />
        </label>
        <div className="form-grid">
          <label>
            {t("product.category")}
            <select
              value={p.category || "Fertilizzante"}
              onChange={(e) => set({ ...p, category: e.target.value })}
            >
              {[
                "Fertilizzante",
                "Radicante",
                "Antiparassitario",
                "Fungicida",
                "Biostimolante",
                "Ammendante",
                "Altro trattamento",
              ].map((c) => (
                <option key={c} value={c}>{categoryLabel(c)}</option>
              ))}
            </select>
          </label>
          <label>
            {t("product.form")}
            <select
              value={p.form || "Liquido"}
              onChange={(e) => set({ ...p, form: e.target.value })}
            >
              {[
                "Liquido",
                "Granulare",
                "Bastoncini",
                "Polvere",
                "Organico",
                "Altro",
              ].map((c) => (
                <option key={c} value={c}>{formLabel(c)}</option>
              ))}
            </select>
          </label>
        </div>
        <label>
          {t("product.dosage")}
          <input
            value={p.dosage || ""}
            onChange={(e) => set({ ...p, dosage: e.target.value })}
            placeholder={t("product.dosagePlaceholder")}
          />
        </label>
        <label>
          {t("product.method")}
          <input
            value={p.applicationMethod || ""}
            onChange={(e) => set({ ...p, applicationMethod: e.target.value })}
            placeholder={t("product.methodPlaceholder")}
          />
        </label>
        <label>
          {t("product.interval")}
          <input
            type="number"
            min={1}
            max={365}
            value={p.applicationIntervalDays ?? ""}
            onChange={(e) =>
              set({
                ...p,
                applicationIntervalDays: e.target.value
                  ? Number(e.target.value)
                  : null,
              })
            }
          />
        </label>
        <label className="check-label">
          <input
            type="checkbox"
            checked={!!p.purchasedOn}
            onChange={(e) =>
              set({
                ...p,
                purchasedOn: e.target.checked ? new Date().toISOString() : null,
              })
            }
          />
          {t("products.purchased")}
        </label>
        {p.purchasedOn && (
          <label>
            {t("products.purchasedOn")}
            <input
              type="date"
              value={new Date(p.purchasedOn).toLocaleDateString("en-CA")}
              onChange={(e) =>
                set({
                  ...p,
                  purchasedOn: e.target.value
                    ? new Date(e.target.value + "T12:00:00").toISOString()
                    : null,
                })
              }
            />
          </label>
        )}
        <label className="check-label">
          <input
            type="checkbox"
            checked={!!p.expiresOn}
            onChange={(e) =>
              set({
                ...p,
                expiresOn: e.target.checked ? new Date().toISOString() : null,
              })
            }
          />
          {t("products.expiry")}
        </label>
        {p.expiresOn && (
          <label>
            {t("products.expiresOn")}
            <input
              type="date"
              value={new Date(p.expiresOn).toLocaleDateString("en-CA")}
              onChange={(e) =>
                set({
                  ...p,
                  expiresOn: e.target.value
                    ? new Date(e.target.value + "T12:00:00").toISOString()
                    : null,
                })
              }
            />
          </label>
        )}
        <label>
          {t("product.notes")}
          <textarea
            rows={4}
            maxLength={20000}
            value={p.notes}
            onChange={(e) => set({ ...p, notes: e.target.value })}
          />
        </label>
        <div className="modal-actions">
          <button type="button" className="button secondary" onClick={onClose}>
            {t("common.cancel")}
          </button>
          <button disabled={busy || uploading} className="button primary">
            {t("product.save")}
          </button>
        </div>
      </form>
    </Modal>
  );
}
function EventEditor({
  action,
  busy,
  onClose,
  onSave,
}: {
  action: CareSelection;
  busy: boolean;
  onClose: () => void;
  onSave: (data: unknown) => Promise<void>;
}) {
  const { t } = useI18n();
  const { kindLabel } = useCareLabels();
  const localDate = (s: string) => {
    const d = new Date(s);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);
  };
  const [health, setHealth] = useState(action.event?.health || "Buona");
  const [symptoms,setSymptoms]=useState<string[]>([]),[areas,setAreas]=useState<string[]>([]),[problem,setProblem]=useState(''),[nextAction,setNextAction]=useState('');
  const [photoPaths,setPhotoPaths]=useState<string[]>([]);
  const [uploading,setUploading]=useState(false);
  const requiresHealth=['Controlla salute','Aggiorna progressi'].includes(action.kind);
  const isNewInspection=action.kind==='Controlla salute'&&!action.event;
  const isGrowth=action.kind==='Aggiorna progressi'&&!action.event;
  const canIncludeFeeding = action.kind === "Annaffia" && !action.event && Boolean(
    action.scheduled?.canIncludeFertilizing ||
    action.scheduled?.includesFertilizing ||
    (!action.scheduled && action.plant._actions.find((a) => a.kind === "Annaffia")?.canIncludeFertilizing)
  );
  const toggleHealthOption=(value:string,values:string[],setValues:(items:string[])=>void)=>setValues(values.includes(value)?values.filter(v=>v!==value):[...values,value]);
  const uploadFiles=async(files:File[])=>{
    setUploading(true);
    try{
      for(const file of files){
        const path=await uploadPhoto(file);
        setPhotoPaths(old=>[...old,path]);
      }
    }catch(e){setError((e as Error).message)}finally{setUploading(false)}
  };
  const [id] = useState(action.event?.id || uid()),
    [date, setDate] = useState(localDate(action.event?.date || todayISO())),
    [note, setNote] = useState(action.event?.note || ""),
    [postponed, setPostponed] = useState(
      action.postponed || action.event?.status === "postponed",
    ),
    [until, setUntil] = useState(
      localDate(
        action.event?.postponedUntil ||
          new Date(Date.now() + 86400000).toISOString(),
      ),
    ),
    [feeding, setFeeding] = useState(canIncludeFeeding),
    [error, setError] = useState("");
  return (
    <Modal title={action.event ? t("event.editTitle") : t("event.confirmTitle")} onClose={onClose}>
      <div className="care-confirm-heading"><span className="care-confirm-symbol">{(() => {const Icon=eventIcon(action.kind);return <Icon size={26}/>})()}</span><p>{kindLabel(action.kind)} · {action.plant.name}</p></div>
      <ActionGuide kind={action.kind} expanded/>
      <form className="care-event-form"
        onSubmit={(e) => {
          e.preventDefault();
          void onSave({
            id,
            kind: action.kind,
            date: new Date(date).toISOString(),
            note: isNewInspection ? healthCheckNote(note,symptoms,areas,problem,nextAction) : note,
            status: postponed ? "postponed" : "completed",
            postponedUntil: postponed ? new Date(until).toISOString() : null,
            health:
              requiresHealth
                ? health
                : action.event?.health,
            photoPaths,
            includingFertilizing: canIncludeFeeding && !postponed && feeding,
            treatmentPlanID:
              action.event?.treatmentPlanID ||
              action.scheduled?.treatmentPlanID ||
              null,
            productID:
              action.event?.productID || action.scheduled?.productID || null,
            expectedApplicationNumber: action.scheduled?.applicationNumber,
            scheduledDueDate: !action.event
              ? action.scheduled?.dueDate
              : undefined,
          }).catch((e) => setError(e.message));
        }}
      >
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        {action.scheduled?.reason && (
          <p className="info-note">{action.scheduled.reason}</p>
        )}
        <label>
          {t("event.when")}
          <input
            type="datetime-local"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </label>
        <label className="check-label">
          <input
            type="checkbox"
            checked={postponed}
            onChange={(e) => setPostponed(e.target.checked)}
          />
          {t("event.postpone")}
        </label>
        {postponed && (
          <label>
            {t("event.postponeUntil")}
            <input
              type="datetime-local"
              required
              value={until}
              onChange={(e) => setUntil(e.target.value)}
            />
          </label>
        )}
        {canIncludeFeeding && !postponed && (
            <>
              <label className="check-label">
                <input
                  type="checkbox"
                  checked={feeding}
                  onChange={(e) => setFeeding(e.target.checked)}
                />
                {t("event.feedTogether")}
              </label>
              <p className="muted small-text">
                {t("event.feedHint")}
              </p>
            </>
          )}
        {requiresHealth&&<fieldset className="care-health-options"><legend>{t("event.healthState")}</legend><div>{healthStates.map(h=><button type="button" key={h} aria-pressed={health===h} onClick={()=>setHealth(h)}><IOSIcon name={h==='Eccellente'?'sparkles':'health'} size={22}/>{t(healthStateKeys[h])}</button>)}</div></fieldset>}
        {isNewInspection&&<section className="care-health-details"><fieldset className="care-health-options"><legend>{t("event.observed")}</legend><div>{healthSymptoms.map(value=><button type="button" key={value} aria-pressed={symptoms.includes(value)} onClick={()=>toggleHealthOption(value,symptoms,setSymptoms)}>{symptoms.includes(value)&&<Check size={16}/>} {t(symptomKeys[value] ?? "event.observed")}</button>)}</div></fieldset><fieldset className="care-health-options"><legend>{t("event.areas")}</legend><div>{healthAreas.map(value=><button type="button" key={value} aria-pressed={areas.includes(value)} onClick={()=>toggleHealthOption(value,areas,setAreas)}>{areas.includes(value)&&<Check size={16}/>} {t(areaKeys[value] ?? "event.areas")}</button>)}</div></fieldset><label>{t("event.problem")}<textarea rows={2} value={problem} onChange={e=>setProblem(e.target.value)}/></label><label>{t("event.nextAction")}<textarea rows={2} value={nextAction} onChange={e=>setNextAction(e.target.value)}/></label></section>}
        {isGrowth && !postponed && (
          <>
            <div className="growth-photo-actions">
              <label className="file-label">
                <Camera size={20} />
                {uploading ? t("common.loading") : t("growth.camera")}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  capture="environment"
                  disabled={uploading}
                  onChange={(e) => {
                    void uploadFiles(Array.from(e.target.files || []));
                    e.target.value = "";
                  }}
                />
              </label>
              <label className="file-label">
                <ImagePlus size={20} />
                {uploading ? t("common.loading") : t("growth.photos")}
                <input
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp"
                  disabled={uploading}
                  onChange={(e) => {
                    void uploadFiles(Array.from(e.target.files || []));
                    e.target.value = "";
                  }}
                />
              </label>
            </div>
            <div className="growth-photos">
              {photoPaths.map((p) => (
                <img key={p} src={photoURL(p, true)} alt={t("growth.photoAlt")} />
              ))}
            </div>
          </>
        )}
        <label>
          {t("event.note")}
          <textarea
            rows={3}
            maxLength={20000}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={t("event.notePlaceholder")}
          />
        </label>
        <div className="modal-actions">
          <button className="button secondary" type="button" onClick={onClose}>
            {t("common.cancel")}
          </button>
          <button className="button primary" disabled={busy}>
            <Check size={16} />
            {postponed ? t("event.savePostpone") : action.event ? t("event.saveChanges") : t("event.complete")}
          </button>
        </div>
      </form>
    </Modal>
  );
}
function MovePlantModal({
  plant,
  rooms,
  busy,
  onClose,
  onSave,
}: {
  plant: Plant;
  rooms: string[];
  busy: boolean;
  onClose: () => void;
  onSave: (data: {
    room: string;
    placement: string;
    date: string;
    note: string;
  }) => Promise<void>;
}) {
  const { t } = useI18n();
  const { placementLabel } = useDomainLabels();
  const localDate = (d: Date) =>
    new Date(d.getTime() - d.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);
  const [room, setRoom] = useState(plant.room);
  const [placement, setPlacement] = useState(
    plant.adaptivePlan?.placement || "Interno luminoso",
  );
  const [date, setDate] = useState(() => localDate(new Date()));
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  return (
    <Modal title={t("detail.moveTitle")} onClose={onClose}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setError("");
          setSaving(true);
          try {
            await onSave({
              room: room.trim(),
              placement,
              date: new Date(date).toISOString(),
              note: note.trim(),
            });
          } catch (e) {
            setError((e as Error).message);
            setSaving(false);
          }
        }}
      >
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <p className="muted small-text">{t("detail.moveIntro")}</p>
        <label>
          {t("detail.moveRoom")}
          <input
            required
            list="move-plant-rooms"
            maxLength={200}
            value={room}
            onChange={(e) => setRoom(e.target.value)}
          />
          <datalist id="move-plant-rooms">
            {rooms.map((r) => (
              <option key={r} value={r} />
            ))}
          </datalist>
        </label>
        <label>
          {t("detail.movePlacement")}
          <select
            value={placement}
            onChange={(e) => setPlacement(e.target.value)}
          >
            {placements.map((p) => (
              <option key={p} value={p}>
                {placementLabel(p)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t("detail.moveDate")}
          <input
            required
            type="datetime-local"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </label>
        <label>
          {t("detail.moveNote")}
          <textarea
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </label>
        <div className="modal-actions">
          <button type="button" className="button secondary" onClick={onClose}>
            {t("common.cancel")}
          </button>
          <button
            className="button primary"
            disabled={busy || saving || !room.trim()}
          >
            {saving && <LoaderCircle size={16} className="spin" />}
            {t("detail.moveConfirm")}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function PlantDetail({
  plant,
  products,
  settings,
  rooms,
  onClose,
  onEdit,
  onAction,
  onEditEvent,
  onDelete,
  onDeleteEvent,
  run,
  busy,
}: {
  plant: Plant;
  products: Product[];
  settings?: Settings;
  rooms: string[];
  onClose: () => void;
  onEdit: () => void;
  onAction: (kind: string, scheduled?: Action) => void;
  onEditEvent: (event: Plant["history"][number]) => void;
  onDelete: () => void;
  onDeleteEvent: (id: string) => void;
  run: (fn: () => Promise<unknown>, message?: string) => Promise<void>;
  busy: boolean;
}) {
  const { t, plural, locale, formatDate, formatNumber } = useI18n();
  const { actionLabel, dueLabel, kindLabel, dateLabel } = useCareLabels();
  const { categoryLabel, lightLabel, potLabel, placementLabel } = useDomainLabels();
  const [tab, setTab] = useState("Scheda"),
    [error, setError] = useState(""),
    [measurements, setMeasurements] = useState<Measure[]>([]),
    [healthOpen,setHealthOpen]=useState(false),
    [labelOpen,setLabelOpen]=useState(false),
    [moveOpen,setMoveOpen]=useState(false),
    [moreOpen,setMoreOpen]=useState(false),
    [growthOpen, setGrowthOpen] = useState(false),
    [growthPhoto, setGrowthPhoto] = useState<{ src: string; label: string; failed?: boolean }>(),
    [adaptiveOpen, setAdaptiveOpen] = useState(false),
    [phoneSection,setPhoneSection]=useState(""),
    [safetyBusy,setSafetyBusy]=useState(false),
    [safetyError,setSafetyError]=useState(""),
    [measureRevision, setMeasureRevision] = useState(0);
  useEffect(() => {
    setTab("Scheda");
    setPhoneSection("");
    setError("");
    setGrowthPhoto(undefined);
  }, [plant.id]);
  useEffect(() => {
    if (tab !== "Misure") return;
    let active=true;
    setMeasurements([]);setError('');
    api<Measure[]>(`plants/${plant.id}/measurements`)
      .then(values=>{if(active)setMeasurements(values)})
      .catch(e=>{if(active)setError(e.message)});
    return ()=>{active=false};
  }, [plant.id, tab]);
  const moreRef=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    if(!moreOpen)return;
    const close=(event:MouseEvent|TouchEvent)=>{if(!moreRef.current?.contains(event.target as Node))setMoreOpen(false)};
    const key=(event:KeyboardEvent)=>{if(event.key==='Escape')setMoreOpen(false)};
    document.addEventListener('mousedown',close);
    document.addEventListener('touchstart',close);
    document.addEventListener('keydown',key);
    return()=>{document.removeEventListener('mousedown',close);document.removeEventListener('touchstart',close);document.removeEventListener('keydown',key)};
  },[moreOpen]);
  const history = plant.history
    .filter((e) => !e.deletedAt)
    .sort((a, b) => b.date.localeCompare(a.date));
  const detailScrollRef=useRef<HTMLDivElement>(null);
  useEffect(()=>{detailScrollRef.current?.scrollTo({top:0})},[plant.id]);
  const [carePage,setCarePage]=useState(1),[growthPage,setGrowthPage]=useState(1);
  useEffect(()=>{setCarePage(1);setGrowthPage(1)},[plant.id,plant._version]);
  const growth=(plant.growthEntries||[]).slice().sort((a,b)=>b.date.localeCompare(a.date));
  const product = products.find((p) => p.id === plant.fertilizerProductID);
  const phone=useIOSLayout();
  useEffect(()=>{
    if(!phone||!phoneSection)return;
    const header=detailScrollRef.current?.querySelector<HTMLElement>(`.ios-section-card[data-section="${phoneSection}"]>button`);
    header?.scrollIntoView({block:'start',behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  },[phone,phoneSection]);
  const detailBody=(
        <div className="detail-body">
          <div className="eyebrow">
            {categoryLabel(plant.category)} · {plant.room}
          </div>
          <h2 className="plant-title">{plant.name}</h2>
          <p className="scientific">
            {plant.species || t("detail.speciesUnknown")}
          </p>
          {!plant.photoPath &&
            plant.catalogImageURL &&
            plant.catalogImageAttribution && (
              <p className="muted small-text">
                {t("detail.photoCredit", { credit: plant.catalogImageAttribution })}
              </p>
            )}
          <div className="quick-actions">
            <button
              className="button primary"
              onClick={() => onAction("Annaffia")}
            >
              <Droplets size={17} />
              {t("detail.water")}
            </button>
            <select
              aria-label={t("detail.otherCareAria")}
              value=""
              onChange={(e) => {
                if (e.target.value) onAction(e.target.value);
              }}
            >
              <option value="">{t("detail.otherCare")}</option>
              {kinds
                .filter((k) => k !== "Annaffia")
                .map((k) => (
                  <option key={k} value={k}>{kindLabel(k)}</option>
                ))}
            </select>
          </div>
          <div className="detail-tabs">
            {detailTabs.map((tabItem) => (
              <button
                key={tabItem.id}
                className={tab === tabItem.id ? "active" : ""}
                onClick={() => setTab(tabItem.id)}
              >
                {t(tabItem.key)}
              </button>
            ))}
          </div>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          {tab === "Scheda" && (
            <>
              <div className="button-row">
                <button className="button secondary" onClick={()=>setLabelOpen(true)}>{t("detail.qr")}</button>
                <button className="button secondary" onClick={()=>setMoveOpen(true)}><ArrowLeftRight size={16}/>{t("detail.move")}</button>
              </div>
              <div className="detail-section ios-plan-content">
                <h3>{t("detail.rhythm")}</h3>
                {plant._actions.map((a) => {
                  const Icon = eventIcon(a.kind);
                  return (
                    <button
                      className="schedule-line"
                      key={a.id}
                      onClick={() => onAction(a.kind, a)}
                    >
                      <span className="schedule-icon">
                        <Icon size={17} />
                      </span>
                      <span>
                        <strong>{actionLabel(a)}</strong>
                        <small>
                          {a.reason || plural("care.everyDays", a.intervalDays)}
                        </small>
                      </span>
                      <span className={a.daysUntil < 0 ? "danger" : ""}>
                        {dueLabel(a.daysUntil)}
                      </span>
                      <ChevronRight size={15} />
                    </button>
                  );
                })}
              </div>
              <div className="detail-section">
                <h3>{t("detail.home")}</h3>
                <div className="fact">
                  <Sun size={18} />
                  <span>{t("detail.exposure")}</span>
                  <strong>{lightLabel(plant.light)}</strong>
                </div>
                <div className="fact">
                  <MapPin size={18} />
                  <span>{t("detail.room")}</span>
                  <strong>{plant.room}</strong>
                </div>
                <button className="button secondary" onClick={()=>setMoveOpen(true)}><ArrowLeftRight size={16}/>{t("detail.move")}</button>
                <div className="fact">
                  <Settings2 size={18} />
                  <span>{t("detail.plan")}</span>
                  <strong>{t(planModeKeys[plant.carePlanMode || "Manuale"] ?? "detail.planMode.manual")}</strong>
                </div>
                {plant.potDiameterCM && (
                  <div className="fact">
                    <Flower2 size={18} />
                    <span>{t("detail.pot")}</span>
                    <strong>
                      {plant.potDiameterCM} cm · {potLabel(plant.potMaterial) || "—"}
                    </strong>
                  </div>
                )}
                {plant.heightCM != null && (
                  <div className="fact">
                    <Ruler size={18} />
                    <span>{t("detail.height")}</span>
                    <strong>{plant.heightCM} cm</strong>
                  </div>
                )}
                {product && (
                  <div className="fact">
                    <FlaskConical size={18} />
                    <span>{t("detail.product")}</span>
                    <strong>{product.name}</strong>
                  </div>
                )}
              </div>
              {plant._learning && (
                <div className="learning ios-plan-content">
                  <Sprout size={19} />
                  <h3>{plant.carePlanMode === "AI" ? t("detail.learningInformational") : t("detail.learning")}</h3>
                  {plant.carePlanMode === "AI" ? (
                    <>
                      <p>{t("detail.learnerObserved", { days: plant._learning.observedIntervalDays ?? plant._learning.learnedIntervalDays })}</p>
                      <small>{t("detail.learnerNotApplied")}</small>
                    </>
                  ) : (
                    <>
                      <p>{plant._learning.explanation}</p>
                      <small>
                        {t("detail.confidence", { percent: Math.round(plant._learning.confidence * 100) })} ·
                        {plant.carePlanMode === "Intelligente" ? t("detail.learningPlan") : t("detail.informative")}
                      </small>
                    </>
                  )}
                </div>
              )}
              <div className="detail-section ios-plan-content">
                <button className="button secondary" onClick={()=>{if(phone&&plant.carePlanMode==='AI'){setPhoneSection('AI');setTab('AI')}else setAdaptiveOpen(true)}}><Sprout size={16}/>{phone&&plant.carePlanMode==='AI'?t('detail.planSetAI'):plant.adaptivePlan ? t('detail.planRecalc') : t('detail.planConfigure')}</button>
              </div>
              {plant.adaptivePlan && (
                <div className="detail-section ios-plan-content">
                  <h3>{t("detail.smartPlan")}</h3>
                  <p>
                    {plant.adaptivePlan.seasonName} ·{" "}
                    {placementLabel(plant.adaptivePlan.placement)}
                  </p>
                  <p className="muted small-text">{plant.adaptivePlan.locationName} · {plant.adaptivePlan.averageTemperature} °C · {plant.adaptivePlan.relativeHumidity}% umidità · {plant.adaptivePlan.precipitationNextWeek} mm in 7 giorni</p>
                  <p className="muted small-text">{plant.adaptivePlan.weatherEnabled ? t("detail.weatherOn") : t("detail.weatherOff")} · {t("detail.calculated", { date: dateLabel(plant.adaptivePlan.generatedAt) })}</p>
                  {plant.adaptivePlan.rationale?.map((r, i) => (
                    <p className="muted small-text" key={i}>
                      {r}
                    </p>
                  ))}
                </div>
              )}
              {plant.adaptivePlan?.climateRevisionHistory?.length ? <details className="detail-section ios-plan-content"><summary>{t("detail.climateHistory")}</summary>{[...plant.adaptivePlan.climateRevisionHistory].reverse().map(r=><p className="small-text" key={r.id}>{dateLabel(r.date)} · {t("detail.climateLine", { from: r.previousWateringDays, to: r.newWateringDays, feedFrom: r.previousFertilizingDays, feedTo: r.newFertilizingDays })}</p>)}</details> : null}
              {plant.careEngineApplied && <p className="muted small-text ios-plan-content">{plant.careEngineApplied.reason}</p>}
              <div className="detail-section safety-section">
                <h3>{t("detail.safety")}</h3>
                {plant.safetyProfile ? (
                  <>
                    <p>
                      {t("detail.pets")}{" "}
                      {plant.safetyProfile.poisonousToPets === true
                        ? t("detail.petsRisk")
                        : plant.safetyProfile.poisonousToPets === false
                          ? t("detail.petsSafe")
                          : t("detail.petsUnknown")}
                      .
                    </p>
                    <p>
                      {t("detail.people")}{" "}
                      {plant.safetyProfile.poisonousToHumans === true
                        ? t("detail.peopleRisk")
                        : plant.safetyProfile.poisonousToHumans === false
                          ? t("detail.peopleSafe")
                          : t("detail.peopleUnknown")}
                      .
                    </p>
                    <small className="muted">
                      {t("detail.safetySource", { source: plant.safetyProfile.sourceName })}
                      {plant.safetyProfile.fetchedAt ? ` · ${dateLabel(plant.safetyProfile.fetchedAt)}` : ""}
                    </small>
                    {plant.safetyProfile.sourceURL && (
                      <a className="small-text" href={plant.safetyProfile.sourceURL} target="_blank" rel="noreferrer">{t("detail.openSource")}</a>
                    )}
                  </>
                ) : (
                  <p className="muted">
                    {t("detail.safetyMissing")}
                  </p>
                )}
                {safetyError && <p className="form-error" role="alert">{safetyError}</p>}
                <button
                  className="button secondary"
                  disabled={busy || safetyBusy || !plant.species.trim()}
                  onClick={() => {
                    setSafetyBusy(true);
                    setSafetyError("");
                    void run(
                      () => api(`plants/${plant.id}/safety/refresh`, { method: "POST" }),
                      t("detail.safetyUpdated"),
                    )
                      .catch((e) => setSafetyError((e as Error).message))
                      .finally(() => setSafetyBusy(false));
                  }}
                >
                  {safetyBusy ? <LoaderCircle size={16} className="spin"/> : <ShieldCheck size={16}/>}
                  {plant.safetyProfile ? t("detail.safetyRefresh") : t("detail.safetySearch")}
                </button>
              </div>
              <div className="detail-section">
                <h3>{t("detail.yourNotes")}</h3>
                <p className="preserve">
                  {plant.notes || t("detail.noNotes")}
                </p>
              </div>
              <button className="text-button danger" onClick={onDelete}>
                <Trash2 size={15} />
                {t("detail.deletePlant")}
              </button>
            </>
          )}
          {tab === "Trattamenti" && (
            <TreatmentPanel
              plant={plant}
              products={products}
              run={run}
              busy={busy}
              onAction={(a) => onAction(a.kind, a)}
            />
          )}
          {tab === "Diario" && (
            <>
              <div className="ios-history-content">
                <PlantTrend history={plant.history} zone={settings?.timezone || "Europe/Rome"} />
                <PlantTimeline plantId={plant.id} />
              </div>
              <div className="ios-growth-content">
              <div className="section-heading">
                <h3>Storie di crescita</h3>
                <button
                  className="icon-button"
                  aria-label="Nuovo aggiornamento"
                  onClick={() => setGrowthOpen(true)}
                >
                  <Plus size={19} />
                </button>
              </div>
              {growth.slice((growthPage-1)*12,growthPage*12).map((g) => (
                  <div className="growth-entry" key={g.id}>
                    <small>
                      {dateLabel(g.date)} · {t(healthStateKeys[g.health] ?? "health.state.good")}
                      {g.heightCM ? ` · ${g.heightCM} cm` : ""}
                    </small>
                    <p>{g.note}</p>
                    <div className="growth-photos">
                      {g.photoPaths.map((path) => {
                        const src = photoURL(path);
                        if (!src) return null;
                        const date = dateLabel(g.date);
                        return (
                          <button
                            className="growth-photo-button"
                            type="button"
                            key={path}
                            aria-label={t("detail.openGrowthPhoto", { date })}
                            onClick={() => setGrowthPhoto({ src, label: t("detail.growthPhotoAlt", { date }) })}
                          >
                            <img src={photoURL(path, true)} alt="" loading="lazy" />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              <ArchivePagination label="Storie di crescita" page={growthPage} size={12} total={growth.length} onPage={setGrowthPage}/>
              </div><div className="ios-history-content">
              <h3 className="history-title">Cronologia delle cure</h3>
              {history.length ? (
                history.slice((carePage-1)*50,carePage*50).map((e) => {
                  const Icon = eventIcon(e.kind);
                  return (
                    <div className="history-event" key={e.id}>
                      <span className="timeline-icon">
                        <Icon size={16} />
                      </span>
                      <div>
                        <strong>
                          {e.kind}
                          {e.status === "postponed" ? " · Rinviata" : ""}
                        </strong>
                        <small>
                          {formatDate(e.date, {
                            dateStyle: "medium",
                            timeStyle: "short",
                          })}
                        </small>
                        {e.note && <p>{e.note}</p>}
                        {e.postponedUntil && (
                          <small>
                            {t("detail.postponedTo", { date: dateLabel(e.postponedUntil) })}
                          </small>
                        )}
                        <div className="history-actions">
                          <button
                            className="text-button"
                            onClick={() => onEditEvent(e)}
                          >
                            Modifica
                          </button>
                          <button
                            className="text-button danger"
                            onClick={() => onDeleteEvent(e.id)}
                          >
                            Elimina
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="gentle-empty">
                  <BookOpen size={23} />
                  <p>Le cure registrate racconteranno la sua storia.</p>
                </div>
              )}
              <ArchivePagination label="Cure della pianta" page={carePage} size={50} total={history.length} onPage={setCarePage}/>
              </div>
            </>
          )}
          {tab === "Misure" && (
            <>
              <h3>Osservazioni e sensori</h3>
              <p className="muted">
                Le misure descrivono una condizione: una singola lettura non
                equivale a una diagnosi.
              </p>
              <ManualMeasurement
                plant={plant}
                onSave={async (data) => {
                  await run(
                    () =>
                      api(`plants/${plant.id}/measurements`, {
                        method: "POST",
                        body: JSON.stringify(data),
                      }),
                    "Misura salvata",
                  );
                  setMeasurements(await api(`plants/${plant.id}/measurements`));
                  setMeasureRevision(v=>v+1);
                }}
              />
              <p className="muted small-text">{t("measures.sourceHint")}</p>
              {measurements.map((m) => (
                <div className="measurement" key={m.id}>
                  <span>
                    <strong>
                      {(
                        {
                          illuminance: "Luce",
                          moisture: "Terreno",
                          humidity: "Umidità",
                          temperature: "Temperatura",
                          conductivity: "Conducibilità",
                        } as Record<string, string>
                      )[m.kind] || m.kind}
                    </strong>
                    <small>
                      {formatDate(m.measured_at, {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </small>
                    <small>
                      {m.source === "manual"
                        ? t("measures.source.manual")
                        : m.source === "smartphoneEstimated"
                          ? t("measures.source.estimated")
                          : m.entity_id}
                    </small>
                    <small className={m.reliability == null ? "muted" : ""}>
                      {m.reliability != null
                        ? t("measures.reliability", {
                            percent: Math.round(m.reliability * 100),
                          })
                        : t("measures.reliabilityUnknown")}
                    </small>
                  </span>
                  <b>
                    {formatNumber(Number(m.value), {
                      maximumFractionDigits: 1,
                    })}{" "}
                    {m.unit}
                  </b>
                </div>
              ))}
              {!measurements.length && (
                <p className="muted">Nessuna misura registrata.</p>
              )}
            </>
          )}
          {tab === "Salute" && <HealthAlbum plant={plant} onNew={()=>setHealthOpen(true)}/>}
          {tab === "Guida" && <>{phone&&<BotanicalLookup scientificName={plant.species} configured={!!(settings?.services?.openplantbook||settings?.services?.perenual)}/>}<PlantKnowledge plant={plant}/></>}
          {tab === "AI" && <PlantAssistant key={plant.id} plant={plant} settings={settings} run={run}/>}

        </div>
  );
  return (
    <aside className={`detail ${phoneSection?"ios-section-open":""} ${phoneSection==="Sicurezza"?"ios-safety-open":""} ${phoneSection==="Piano"?"ios-plan-open":""} ${phoneSection==="Crescita"?"ios-growth-open":""} ${phoneSection==="Diario"?"ios-history-open":""}`}>
      <header className="detail-top">
        <button
          className="icon-button"
          aria-label={t("detail.closePlant")}
          onClick={onClose}
        >
          <ArrowLeft size={20} className="desktop-symbol"/><ChevronLeft size={24} className="mobile-symbol"/>
        </button>
        <span className="desktop-detail-caption">{t("detail.yourPlant")}</span><span className="ios-detail-caption">{plant.name}</span>
        <button
          className="icon-button desktop-detail-edit"
          aria-label={t("detail.editPlant")}
          onClick={onEdit}
        >
          <Pencil size={18} />
        </button>
        <button className="ios-plan-button" aria-label={plant.carePlanMode==='AI'?t('detail.planSetAI'):plant.carePlanMode==='Intelligente'?t('detail.planConfigure'):t('detail.planEditManual')} onClick={()=>{if(plant.carePlanMode==='AI'){setPhoneSection('AI');setTab('AI')}else if(plant.carePlanMode==='Intelligente'){setAdaptiveOpen(true)}else onEdit()}}>{plant.carePlanMode==='AI'?<IOSIcon name="brain" size={25}/>:plant.carePlanMode==='Intelligente'?<Sprout size={25}/>:<Pencil size={23}/>}</button>
        <div className="ios-detail-more" ref={moreRef}>
          <button type="button" className="ios-more-trigger" aria-label={t("detail.moreActions")} aria-expanded={moreOpen} onClick={()=>setMoreOpen(v=>!v)}><IOSIcon name="ellipsis" size={23}/></button>
          {moreOpen && <div className="ios-more-menu" role="menu">
            <button type="button" role="menuitem" onClick={()=>{setMoreOpen(false);onEdit()}}><IOSIcon name="sliders" size={22}/><span>{t("detail.edit")}</span></button>
            <button type="button" role="menuitem" onClick={()=>{setMoreOpen(false);setMoveOpen(true)}}><IOSIcon name="swap" size={22}/><span>{t("detail.move")}</span></button>
          </div>}
        </div>
      </header>
      <div className="detail-scroll" ref={detailScrollRef}>
        <div className={phone ? "ios-plant-overview-host" : "ios-plant-overview-host desktop-ios-overview"}>
          <IOSPlantOverview plant={plant} products={products} openSection={phoneSection} sectionContent={phoneSection==='Consigli'?<CareInsights plant={plant} revision={measureRevision} active={settings?.careEngineMode==='active'}/>:detailBody} onAction={onAction} onLabel={()=>setLabelOpen(true)} onSection={section=>{setPhoneSection(section);setTab(!section||['Piano','Sicurezza','Consigli','Prodotto','Note'].includes(section)?'Scheda':section==='Crescita'?'Diario':section)}}/>
        </div>
      </div>
      {healthOpen && <HealthPhotoEditor key={plant.id} plant={plant} onClose={()=>setHealthOpen(false)} onSaved={()=>run(async()=>{},"Controllo sanitario salvato")}/>}
      {labelOpen && <PlantLabel plant={plant} settings={settings} onClose={()=>setLabelOpen(false)}/>}
      {moveOpen && <MovePlantModal plant={plant} rooms={rooms} busy={busy} onClose={()=>setMoveOpen(false)} onSave={async(data)=>{await run(()=>api(`plants/${plant.id}/move`,{method:"POST",body:JSON.stringify({...data,version:plant._version})}),t("detail.moved"));setMoveOpen(false)}}/>}
      {adaptiveOpen && <AdaptiveEditor key={plant.id} plant={plant} defaultLocation={settings?.location} onClose={()=>setAdaptiveOpen(false)} onApplied={()=>run(async()=>{}, "Piano intelligente applicato")}/>}
      {growthPhoto && (
        <Modal title={growthPhoto.label} onClose={() => setGrowthPhoto(undefined)}>
          {growthPhoto.failed ? (
            <p role="alert">{t("detail.growthPhotoUnavailable")}</p>
          ) : (
            <img
              className="growth-photo-original"
              src={growthPhoto.src}
              alt={growthPhoto.label}
              onError={() => setGrowthPhoto((photo) => photo && { ...photo, failed: true })}
            />
          )}
        </Modal>
      )}
      {growthOpen && (
        <GrowthEditor
          busy={busy}
          onClose={() => setGrowthOpen(false)}
          onSave={async (value) => {
            await run(
              () =>
                api(`plants/${plant.id}/growth`, {
                  method: "POST",
                  body: JSON.stringify(value),
                }),
              "Diario aggiornato",
            );
            setGrowthOpen(false);
          }}
        />
      )}
    </aside>
  );
}
function ManualMeasurement({
  plant,
  onSave,
}: {
  plant: Plant;
  onSave: (data: unknown) => Promise<void>;
}) {
  const { t } = useI18n();
  const [kind, setKind] = useState("illuminance"),
    [value, setValue] = useState(""),
    [error, setError] = useState("");
  return (
    <form
      className="manual-measure"
      onSubmit={(e) => {
        e.preventDefault();
        void onSave({
          kind,
          value: Number(value),
          unit: (
            {
              illuminance: "lx",
              moisture: "%",
              humidity: "%",
              temperature: "°C",
              conductivity: "µS/cm",
            } as Record<string, string>
          )[kind],
        })
          .then(() => setValue(""))
          .catch((e) => setError(e.message));
      }}
    >
      <label>
        {t("measure.type")}
        <select value={kind} onChange={(e) => setKind(e.target.value)}>
          <option value="illuminance">{t("measure.light")}</option>
          <option value="moisture">{t("measure.soilMoisture")}</option>
          <option value="humidity">{t("measure.airHumidity")}</option>
          <option value="temperature">{t("measure.temperature")}</option>
          <option value="conductivity">{t("measure.conductivity")}</option>
        </select>
      </label>
      <label>
        {t("measure.value")}
        <input
          aria-label={t("measure.valueAria", { name: plant.name })}
          type="number"
          required
          step="any"
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
      </label>
      <button className="button secondary">{t("measure.save")}</button>
      {error && <p className="form-error">{error}</p>}
    </form>
  );
}
function GrowthEditor({
  busy,
  onClose,
  onSave,
}: {
  busy: boolean;
  onClose: () => void;
  onSave: (value: unknown) => Promise<void>;
}) {
  const { t } = useI18n();
  const [note, setNote] = useState(""),
    [health, setHealth] = useState("Buona"),
    [height, setHeight] = useState(""),
    [paths, setPaths] = useState<string[]>([]),
    [uploading, setUploading] = useState(false),
    [error, setError] = useState("");
  const uploadFiles = async (files: File[]) => {
    setUploading(true);
    setError("");
    try {
      for (const file of files) {
        const path = await uploadPhoto(file);
        setPaths((old) => [...old, path]);
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setUploading(false);
    }
  };
  return (
    <Modal title={t("growth.title")} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void onSave({
            note,
            health,
            heightCM: height ? Number(height) : null,
            photoPaths: paths,
          }).catch((e) => setError(e.message));
        }}
      >
        <label>
          {t("growth.health")}
          <select value={health} onChange={(e) => setHealth(e.target.value)}>
            {healthStates.map((s) => (
              <option key={s} value={s}>{t(healthStateKeys[s])}</option>
            ))}
          </select>
        </label>
        <label>
          {t("growth.height")}
          <input
            type="number"
            min={0}
            max={10000}
            step=".1"
            value={height}
            onChange={(e) => setHeight(e.target.value)}
          />
        </label>
        <label>
          {t("growth.note")}
          <textarea
            rows={4}
            maxLength={20000}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </label>
        <div className="growth-photo-actions">
          <label className="file-label">
            <Camera size={20} />
            {uploading ? t("common.loading") : t("growth.camera")}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              capture="environment"
              disabled={uploading}
              onChange={(e) => {
                void uploadFiles(Array.from(e.target.files || []));
                e.target.value = "";
              }}
            />
          </label>
          <label className="file-label">
            <ImagePlus size={20} />
            {uploading ? t("common.loading") : t("growth.photos")}
            <input
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp"
              disabled={uploading}
              onChange={(e) => {
                void uploadFiles(Array.from(e.target.files || []));
                e.target.value = "";
              }}
            />
          </label>
        </div>
        <div className="growth-photos">
          {paths.map((p) => (
            <img key={p} src={photoURL(p, true)} alt={t("growth.photoAlt")} />
          ))}
        </div>
        {error && <p className="form-error">{error}</p>}
        <div className="modal-actions">
          <button type="button" className="button secondary" onClick={onClose}>
            {t("common.cancel")}
          </button>
          <button className="button primary" disabled={busy || uploading}>
            {t("growth.save")}
          </button>
        </div>
      </form>
    </Modal>
  );
}
function BackupTool({
  run,
}: {
  run: (fn: () => Promise<unknown>, message?: string) => Promise<void>;
}) {
  const { t, plural, formatNumber } = useI18n();
  const fileInput = useRef<HTMLInputElement>(null);
  const previewHeading = useRef<HTMLHeadingElement>(null);
  const focusFileAfterImport = useRef(false);
  const [file, setFile] = useState<File>(),
    [preview, setPreview] = useState<{
      web: boolean;
      current: {
        plants: number;
        trashed: number;
        entities: number;
        measurements: number;
      };
      counts: Record<string, number>;
      photos: number;
      measurements: number;
      missingPhotos: string[];
    }>(),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [restoreConfirm, setRestoreConfirm] = useState(false),
    [photoReport, setPhotoReport] = useState<{
      files: { name: string; bytes: number; recent: boolean }[];
      count: number;
      bytes: number;
      deletable: number;
      recent: number;
    }>(),
    [photoBusy, setPhotoBusy] = useState(false),
    [photoConfirm, setPhotoConfirm] = useState(false);
  useEffect(() => {
    if (!busy && focusFileAfterImport.current) {
      focusFileAfterImport.current = false;
      fileInput.current?.focus();
    }
  }, [busy]);
  useEffect(() => {
    if (preview) previewHeading.current?.focus();
  }, [preview]);
  const photoSize = (bytes: number) =>
    `${formatNumber(bytes / (1024 * 1024), { maximumFractionDigits: 1 })} MB`;
  const scanPhotos = async () => {
    setPhotoBusy(true);
    setError("");
    try {
      setPhotoReport(await api("photos/orphans"));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setPhotoBusy(false);
    }
  };
  const cleanupPhotos = async () => {
    if (!photoReport) return;
    setPhotoBusy(true);
    setError("");
    try {
      await run(
        () =>
          api("photos/cleanup", {
            method: "POST",
            body: JSON.stringify({
              names: photoReport.files
                .filter((item) => !item.recent)
                .map((item) => item.name),
            }),
          }),
        t("backup.photoCleanupDone"),
      );
      setPhotoConfirm(false);
      await scanPhotos();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setPhotoBusy(false);
    }
  };
  const inspect = async (f?: File) => {
    setFile(f);
    setPreview(undefined);
    setRestoreConfirm(false);
    setError("");
    if (!f) return;
    setBusy(true);
    const body = new FormData();
    body.append("file", f);
    try {
      setPreview(await api("import/preview", { method: "POST", body }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const importArchive = async () => {
    if (!file || !preview) return;
    const replace =
      preview.web &&
      (preview.current.entities > 0 || preview.current.measurements > 0);
    const body = new FormData();
    body.append("file", file);
    setBusy(true);
    setError("");
    try {
      await run(
        () =>
          api(replace ? "import?replace=true" : "import", {
            method: "POST",
            body,
          }),
        replace ? t("backup.restoreDone") : t("backup.imported"),
      );
      setPreview(undefined);
      setFile(undefined);
      setRestoreConfirm(false);
      if (fileInput.current) fileInput.current.value = "";
      focusFileAfterImport.current = true;
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const current = preview?.current;
  const replace = Boolean(
    preview?.web &&
      current &&
      (current.entities > 0 || current.measurements > 0),
  );
  const countLabels: Record<string, "plants" | "products" | "species" | "recommendations" | "proposals"> = {
    plants: "plants",
    fertilizers: "products",
    speciesBiologies: "species",
    recommendations: "recommendations",
    proposals: "proposals",
  };
  return (
    <section className="panel">
      <h2>{t("backup.hero")}</h2>
      <p className="muted">{t("backup.intro")}</p>
      <label className="import-drop">
        <Upload size={27} />
        <strong>{file?.name || t("backup.choose")}</strong>
        <small>{t("backup.formats")}</small>
        <input
          ref={fileInput}
          type="file"
          aria-label={t("backup.choose")}
          accept="application/json,application/zip,.json,.zip"
          disabled={busy}
          onChange={(e) => void inspect(e.target.files?.[0])}
        />
      </label>
      <div role="status">
        {busy && !restoreConfirm && (
          <p><LoaderCircle className="spin" size={17} aria-hidden="true" /> {t("backup.verifying")}</p>
        )}
      </div>
      {preview && (
        <div className="import-preview">
          <h3 ref={previewHeading} tabIndex={-1}>{preview.web ? "PlantCare Web" : t("backup.nativeFormat")}</h3>
          <p className="muted small-text">{t("backup.contents")}</p>
          <div className="import-counts">
            {Object.entries(preview.counts).map(([k, n]) => {
              const label = countLabels[k];
              return label ? (
                <span key={k}>
                  <b>{n}</b>
                  {plural(`backup.${label}`, n)}
                </span>
              ) : (
                <span key={k}>
                  <b>{n}</b>
                  {k}
                </span>
              );
            })}
            <span>
              <b>{preview.photos}</b>
              {plural("backup.photos", preview.photos)}
            </span>
          </div>
          {preview.missingPhotos.length > 0 && (
            <p className="danger">
              {plural("backup.missingPhotos", preview.missingPhotos.length)}
            </p>
          )}
          {replace && current ? (
            <div className="restore-recap">
              <h3>{t("backup.restoreTitle")}</h3>
              <p className="muted small-text">{t("backup.restoreText")}</p>
              <p>
                <strong>{t("backup.currentTitle")}</strong>
              </p>
              <div className="import-counts">
                <span>
                  <b>{current.plants}</b>
                  {plural("backup.plants", current.plants)}
                </span>
                {current.trashed > 0 && (
                  <span>
                    <b>{current.trashed}</b>
                    {t("backup.trashed")}
                  </span>
                )}
                <span>
                  <b>{current.measurements}</b>
                  {plural("backup.events", current.measurements)}
                </span>
              </div>
              <button
                type="button"
                className="button destructive"
                disabled={busy}
                onClick={() => setRestoreConfirm(true)}
              >
                <RotateCcw size={17} aria-hidden="true" />
                {t("backup.restore")}
              </button>
            </div>
          ) : (
            <>
              <button
                className="button primary"
                disabled={
                  busy ||
                  (!preview.web &&
                    (Boolean(current?.entities) ||
                      Boolean(current?.measurements)))
                }
                onClick={() => void importArchive()}
              >
                {t("backup.import")}
              </button>
              {!preview.web &&
                (Boolean(current?.entities) ||
                  Boolean(current?.measurements)) && (
                  <p className="muted">{t("backup.emptyOnly")}</p>
                )}
            </>
          )}
        </div>
      )}
      {restoreConfirm && (
        <Modal title={t("backup.restoreTitle")} onClose={() => { if (!busy) setRestoreConfirm(false); }}>
          <p>{t("backup.restoreText")}</p>
          <div role="status">{busy && <p>{t("backup.restoring")}</p>}</div>
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="modal-actions">
            <button type="button" className="button secondary" disabled={busy} onClick={() => setRestoreConfirm(false)}>
              {t("common.cancel")}
            </button>
            <button type="button" className="button destructive" disabled={busy} onClick={() => void importArchive()}>
              {t("backup.restoreConfirm")}
            </button>
          </div>
        </Modal>
      )}
      {error && !restoreConfirm && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <hr />
      <h3>{t("backup.exportTitle")}</h3>
      <p className="muted">{t("backup.exportText")}</p>
      <a className="button secondary" href="api/backup" download>
        <Download size={17} />
        {t("backup.download")}
      </a>
      <hr />
      <h3>{t("backup.photoCleanupTitle")}</h3>
      <p className="muted">{t("backup.photoCleanupText")}</p>
      <button
        className="button secondary"
        disabled={photoBusy}
        onClick={() => void scanPhotos()}
      >
        {photoBusy ? <LoaderCircle size={17} className="spin" /> : <ImagePlus size={17} />}
        {photoBusy ? t("backup.photoScanning") : t("backup.photoScan")}
      </button>
      {photoReport && (
        <div className="import-preview">
          {photoReport.count ? (
            <>
              <p>
                <strong>
                  {plural("backup.photoOrphans", photoReport.deletable, {
                    size: photoSize(
                      photoReport.files
                        .filter((item) => !item.recent)
                        .reduce((sum, item) => sum + item.bytes, 0),
                    ),
                  })}
                </strong>
              </p>
              {photoReport.recent > 0 && (
                <p className="muted small-text">
                  {t("backup.photoRecent", { count: photoReport.recent })}
                </p>
              )}
              {photoReport.deletable > 0 &&
                (photoConfirm ? (
                  <div className="button-row">
                    <button
                      type="button"
                      className="button secondary"
                      disabled={photoBusy}
                      onClick={() => setPhotoConfirm(false)}
                    >
                      {t("common.cancel")}
                    </button>
                    <button
                      type="button"
                      className="button destructive"
                      disabled={photoBusy}
                      onClick={() => void cleanupPhotos()}
                    >
                      {t("backup.photoConfirm")}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="button destructive"
                    disabled={photoBusy}
                    onClick={() => setPhotoConfirm(true)}
                  >
                    <Trash2 size={17} />
                    {t("backup.photoDelete", { count: photoReport.deletable })}
                  </button>
                ))}
            </>
          ) : (
            <p className="muted">{t("backup.photoNone")}</p>
          )}
        </div>
      )}
    </section>
  );
}
function DefaultLocationEditor({
  location,
  onClose,
  onSave,
  onClear,
}: {
  location?: LocationMatch | null;
  onClose: () => void;
  onSave: (location: LocationMatch) => Promise<void>;
  onClear: () => Promise<void>;
}) {
  const { t } = useI18n();
  const [query, setQuery] = useState(location?.name || "");
  const [results, setResults] = useState<LocationMatch[]>([]);
  const [selected, setSelected] = useState<LocationMatch | undefined>(
    location || undefined,
  );
  const [touched, setTouched] = useState(false);
  const [searching, setSearching] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!touched) return;
    const value = query.trim();
    if (value.length < 2) {
      setResults([]);
      return;
    }
    let active = true;
    const timer = setTimeout(async () => {
      setSearching(true);
      setError("");
      try {
        const found = await api<LocationMatch[]>(
          `weather/locations?q=${encodeURIComponent(value)}`,
        );
        if (active) setResults(found);
      } catch (e) {
        if (active) setError((e as Error).message);
      } finally {
        if (active) setSearching(false);
      }
    }, 400);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, touched]);
  return (
    <Modal title={t("settings.locationTitle")} onClose={onClose}>
      <p className="muted small-text">{t("settings.locationIntro")}</p>
      <label>
        {t("settings.locationSearch")}
        <input
          value={query}
          maxLength={100}
          onChange={(e) => {
            setTouched(true);
            setQuery(e.target.value);
            setSelected(undefined);
          }}
          placeholder={t("settings.locationPlaceholder")}
        />
      </label>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {searching && (
        <p className="muted small-text" role="status">
          {t("settings.locationSearching")}
        </p>
      )}
      {!searching && touched && query.trim().length >= 2 && !results.length && !error && (
        <p className="muted small-text">{t("settings.locationNoMatch")}</p>
      )}
      <div className="location-options">
        {results.map((item) => (
          <button
            type="button"
            key={`${item.latitude},${item.longitude},${item.name}`}
            className={selected?.latitude === item.latitude && selected?.longitude === item.longitude ? "selected" : ""}
            onClick={() => {
              setSelected(item);
              setQuery(item.name);
              setResults([]);
            }}
          >
            <MapPin size={17} />
            <span>
              <strong>{item.name}</strong>
              {item.detail && <small>{item.detail}</small>}
            </span>
            {selected?.latitude === item.latitude && selected?.longitude === item.longitude && (
              <Check size={17} />
            )}
          </button>
        ))}
      </div>
      {selected && (
        <p className="guide-tip small-text">
          {selected.name}
          {selected.detail ? ` · ${selected.detail}` : ""} ·{" "}
          {selected.latitude.toFixed(4)}, {selected.longitude.toFixed(4)}
        </p>
      )}
      <div className="modal-actions">
        <button type="button" className="button secondary" onClick={onClose}>
          {t("common.cancel")}
        </button>
        {location && (
          <button
            type="button"
            className="button secondary"
            disabled={saving}
            onClick={async () => {
              setSaving(true);
              setError("");
              try {
                await onClear();
              } catch (e) {
                setError((e as Error).message);
                setSaving(false);
              }
            }}
          >
            {t("settings.locationClear")}
          </button>
        )}
        <button
          type="button"
          className="button primary"
          disabled={!selected || saving}
          onClick={async () => {
            if (!selected) return;
            setSaving(true);
            setError("");
            try {
              await onSave(selected);
            } catch (e) {
              setError((e as Error).message);
              setSaving(false);
            }
          }}
        >
          {saving && <LoaderCircle size={16} className="spin" />}
          {t("settings.locationSave")}
        </button>
      </div>
    </Modal>
  );
}
function SettingsTool({
  settings,
  run,
}: {
  settings: Settings;
  run: (fn: () => Promise<unknown>, message?: string) => Promise<void>;
}) {
  const { t, plural, preference, setPreference, formatNumber, formatDate } = useI18n();
  const [locationOpen, setLocationOpen] = useState(false);
  const [storage, setStorage] = useState<{
      photoDirectory: string;
      photos: number;
      photoBytes: number;
      databaseBytes: number;
      freeBytes: number;
      shared: boolean;
    }>(),
    [error, setError] = useState("");
  useEffect(() => {
    api<typeof storage>("storage")
      .then(setStorage)
      .catch((e) => setError(e.message));
  }, []);
  const size = (n: number) =>
    formatNumber(n / (1024 * 1024), { maximumFractionDigits: 1 }) + " MB";
  return (
    <section className="panel">
      <h2>{t("settings.title")}</h2>
      <p className="muted">{t("settings.description")}</p>
      <TextSizeControl />
      <dl className="settings-list">
        <div>
          <dt>{t("settings.language")}</dt>
          <dd>
            <select
              aria-label={t("settings.language")}
              value={preference}
              onChange={(e) => setPreference(e.target.value as LanguagePreference)}
            >
              <option value="auto">{t("settings.languageAuto")}</option>
              <option value="it">{t("settings.languageIt")}</option>
              <option value="en">{t("settings.languageEn")}</option>
            </select>
            <small className="muted">{t("settings.languageHint")}</small>
          </dd>
        </div>
        <div>
          <dt>{t("settings.location")}</dt>
          <dd>
            {settings.location ? (
              <>
                <strong>{settings.location.name}</strong>
                {settings.location.detail && (
                  <small className="muted">{settings.location.detail}</small>
                )}
                <small className="muted">
                  {t("settings.locationCoords", {
                    lat: settings.location.latitude.toFixed(4),
                    lon: settings.location.longitude.toFixed(4),
                  })}
                </small>
              </>
            ) : (
              <span className="muted">{t("settings.locationMissing")}</span>
            )}
            <button
              className="button secondary"
              onClick={() => setLocationOpen(true)}
            >
              <MapPin size={16} />
              {settings.location
                ? t("settings.locationEdit")
                : t("settings.locationSet")}
            </button>
          </dd>
        </div>
        <div>
          <dt>{t("settings.version")}</dt>
          <dd>{settings.version}</dd>
        </div>
        <div>
          <dt>{t("settings.timezone")}</dt>
          <dd>{settings.timezone}</dd>
        </div>
        <div>
          <dt>{t("settings.ai")}</dt>
          <dd>
            {settings.aiConfigured
              ? `${settings.aiProvider} · ${settings.aiModel}`
              : t("settings.aiNotConfigured")}
          </dd>
        </div>
        <div>
          <dt>{t("settings.autoApply")}</dt>
          <dd>{settings.autoApplyAI ? t("settings.enabled") : t("settings.disabled")}</dd>
        </div>
        <div>
          <dt>{t("settings.retention")}</dt>
          <dd>{plural("settings.days", settings.measurementRetentionDays)}</dd>
        </div>
        {settings.careEngineMode && (
          <div>
            <dt>{t("settings.careEngine")}</dt>
            <dd>
              <span className="care-engine-state" data-mode={settings.careEngineMode}>
                {settings.careEngineMode === "active"
                  ? t("settings.careEngineActive")
                  : t("settings.careEngineShadow")}
              </span>
              <small className="muted">{t("settings.careEngineNow")}</small>
              <ul className="care-engine-modes">
                <li data-current={settings.careEngineMode === "active"}>
                  <strong>{t("settings.careEngineActive")}</strong>
                  <span>{t("settings.careEngineActiveHint")}</span>
                </li>
                <li data-current={settings.careEngineMode === "shadow"}>
                  <strong>{t("settings.careEngineShadow")}</strong>
                  <span>{t("settings.careEngineShadowHint")}</span>
                </li>
              </ul>
              <small className="muted">{t("settings.careEngineAddon")}</small>
            </dd>
          </div>
        )}
        <div>
          <dt>{t("settings.experience")}</dt>
          <dd>
            <select
              aria-label={t("settings.experience")}
              value={settings.experience || "intermedio"}
              onChange={(e) => {
                void run(
                  () =>
                    api("preferences", {
                      method: "PUT",
                      body: JSON.stringify({ experience: e.target.value }),
                    }),
                  t("settings.experienceSaved"),
                );
              }}
            >
              <option value="principiante">{t("settings.experience.beginner")}</option>
              <option value="intermedio">{t("settings.experience.intermediate")}</option>
              <option value="esperto">{t("settings.experience.expert")}</option>
              <option value="professionista">{t("settings.experience.professional")}</option>
            </select>
            <small className="muted">{t("settings.experienceHint")}</small>
          </dd>
        </div>
        {settings.adaptiveStatus && <div><dt>{t("settings.weather")}</dt><dd>{settings.adaptiveStatus.errors ? plural("settings.weatherErrors", settings.adaptiveStatus.errors) : t("settings.lastRun", { date: formatDate(settings.adaptiveStatus.lastRun, { dateStyle: "short", timeStyle: "short" }) })}</dd></div>}
        {storage && (
          <>
            <div>
              <dt>{t("settings.database")}</dt>
              <dd>{size(storage.databaseBytes)}</dd>
            </div>
            <div>
              <dt>{t("settings.photos")}</dt>
              <dd>
                {formatNumber(storage.photos)} · {size(storage.photoBytes)}
              </dd>
            </div>
            <div>
              <dt>{t("settings.freeSpace")}</dt>
              <dd>{size(storage.freeBytes)}</dd>
            </div>
            <div>
              <dt>{t("settings.photoFolder")}</dt>
              <dd>
                <code>{storage.photoDirectory}</code>
              </dd>
            </div>
          </>
        )}
      </dl>
      <div className="info-note">
        <CircleHelp size={20} />
        <p>{t("settings.sharedNote")}</p>
      </div>
      {error && <p className="form-error">{error}</p>}
      {locationOpen && (
        <DefaultLocationEditor
          location={settings.location}
          onClose={() => setLocationOpen(false)}
          onSave={async (location) => {
            await run(
              () =>
                api("preferences/location", {
                  method: "PUT",
                  body: JSON.stringify(location),
                }),
              t("settings.locationSaved"),
            );
            setLocationOpen(false);
          }}
          onClear={async () => {
            await run(
              () =>
                api("preferences/location", {
                  method: "DELETE",
                }),
              t("settings.locationCleared"),
            );
            setLocationOpen(false);
          }}
        />
      )}
    </section>
  );
}
function SensorsTool({
  plants,
  settings,
  run,
}: {
  plants: Plant[];
  settings?: Settings;
  run: (fn: () => Promise<unknown>, message?: string) => Promise<void>;
}) {
  const { t, formatNumber } = useI18n();
  const [sensors, setSensors] = useState<Sensor[]>([]),
    [mappings, setMappings] = useState<Mapping[]>([]),
    [entity, setEntity] = useState(""),
    [target, setTarget] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    Promise.all([api<Sensor[]>("sensors"), api<Mapping[]>("sensor-mappings")])
      .then(([s, m]) => {
        setSensors(s);
        setMappings(m);
      })
      .catch((e) => setError(e.message));
  }, []);
  const rooms = [...new Set(plants.map((p) => p.room))];
  const save = async (next: Mapping[]) => {
    setBusy(true);
    try {
      await run(
        () =>
          api("sensor-mappings", { method: "PUT", body: JSON.stringify(next) }),
        "Associazioni salvate",
      );
      setMappings(next);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="panel">
      <div className="section-heading">
        <h2>Sensori di casa</h2>
        <button
          className="button secondary"
          disabled={busy || !settings?.sensorsConfigured}
          onClick={() => {
            setBusy(true);
            void run(
              () => api("sensors/poll", { method: "POST" }),
              "Sensori aggiornati",
            )
              .catch((e) => setError(e.message))
              .finally(() => setBusy(false));
          }}
        >
          <RotateCw size={16} />
          Aggiorna
        </button>
      </div>
      <p className="muted">
        Autorizza le entità in <code>exposed_entities</code> nelle opzioni
        dell’add-on. Sono ammesse temperatura, umidità, luce, umidità terreno e
        conducibilità.
      </p>
      {!settings?.sensorsConfigured && (
        <p className="info-note">
          Il collegamento ai sensori sarà disponibile eseguendo l’add-on su Home
          Assistant.
        </p>
      )}
      {sensors.map((s) => (
        <div className="sensor-line" key={s.entityID}>
          <Thermometer size={18} />
          <span>
            <strong>{s.name}</strong>
            <small>{s.entityID}</small>
          </span>
          <b>
            {formatNumber(s.value, { maximumFractionDigits: 1 })}{" "}
            {s.unit}
          </b>
        </div>
      ))}
      <form
        className="mapping-form"
        onSubmit={(e) => {
          e.preventDefault();
          const next = [
            ...mappings,
            {
              entityID: entity,
              ...(target.startsWith("room:")
                ? { room: target.slice(5) }
                : { plantID: target }),
            },
          ];
          void save(next);
        }}
      >
        <label>
          Sensore
          <select
            required
            value={entity}
            onChange={(e) => setEntity(e.target.value)}
          >
            <option value="">Scegli un sensore</option>
            {sensors.map((s) => (
              <option key={s.entityID} value={s.entityID}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Associa a
          <select
            required
            value={target}
            onChange={(e) => setTarget(e.target.value)}
          >
            <option value="">Pianta o ambiente</option>
            <optgroup label="Piante">
              {plants.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </optgroup>
            <optgroup label="Ambienti">
              {rooms.map((r) => (
                <option key={r} value={"room:" + r}>
                  {r}
                </option>
              ))}
            </optgroup>
          </select>
        </label>
        <button
          className="button primary"
          disabled={busy || !entity || !target}
        >
          <Plus size={16} />
          Associa
        </button>
      </form>
      {mappings.map((m, i) => (
        <div className="mapping-line" key={i}>
          <span>
            {m.entityID}
            <small>
              {m.room ||
                plants.find((p) => p.id === m.plantID)?.name ||
                "Pianta non disponibile"}
            </small>
          </span>
          <button
            className="icon-button danger"
            aria-label="Rimuovi associazione"
            disabled={busy}
            onClick={() => void save(mappings.filter((_, j) => i !== j))}
          >
            <Trash2 size={16} />
          </button>
        </div>
      ))}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <I18nProvider>
      <TextSizeProvider>
        <App />
      </TextSizeProvider>
    </I18nProvider>
  </React.StrictMode>,
);

function ArchivePagination({label,page,size,total,onPage}:{label:string;page:number;size:number;total:number;onPage:(page:number)=>void}){
 const {t}=useI18n();
 if(total<=size)return null;
 return <nav className="archive-pagination" aria-label={label}><p className="muted small-text">{t("common.range",{from:(page-1)*size+1,to:Math.min(page*size,total),total})}</p><div className="button-row"><button className="button secondary" disabled={page===1} onClick={()=>onPage(page-1)}>{t("common.previous")}</button><button className="button secondary" disabled={page*size>=total} onClick={()=>onPage(page+1)}>{t("common.next")}</button></div></nav>;
}
