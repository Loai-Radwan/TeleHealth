"use client";


import SiteHeader from "@/app/components/site-header";
import { useLanguage } from "@/app/components/language-provider";
import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import dynamic from "next/dynamic";
import { demoData } from "@/lib/demo-data";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { createLocalId } from "@/lib/local-id";
import type { Appointment, AppointmentStatus, DemoData, Doctor, Facility, ServiceType, DoctorApplication, ApplicationStatus } from "@/lib/types";

type Language = "ar" | "en";
type AdminTab = "overview" | "applications" | "appointments" | "doctors" | "facilities";
type Modal = "profile" | "booking" | "tracking" | "assistant" | "success" | "application-success" | "provider" | null;
const STORAGE_KEY = "tele-health-demo-v3";
const cities = ["إب", "صنعاء", "تعز", "عدن"];
const specialties = ["طب الأطفال", "طب القلب", "الجلدية", "طب الأسنان", "طب الأسرة", "العظام"];
const englishSpecialty: Record<string, string> = { "طب الأطفال": "Pediatrics", "طب القلب": "Cardiology", "الجلدية": "Dermatology", "طب الأسنان": "Dentistry", "طب الأسرة": "Family medicine", "العظام": "Orthopedics" };
const ClinicMap = dynamic(() => import("./clinic-map"), { ssr: false, loading: () => <div className="map-loading">Loading clinic map…</div> });
const copy = {
  ar: { banner: "نسخة تجريبية · بيانات توضيحية غير حقيقية", home: "الرئيسية", doctors: "الأطباء", facilities: "المنشآت", track: "تتبّع طلبك", heroKicker: "رعاية صحية أقرب إليك", titleA: "طبيبك المناسب،", titleB: "في المكان المناسب.", heroText: "اعثر على أطباء ومنشآت صحية في اليمن. قارن الخيارات واطلب موعدك بسهولة.", searchHead: "اعثر على الرعاية التي تحتاجها", searchHint: "ابدأ بالتخصص أو اسم الطبيب أو المنشأة", search: "التخصص أو اسم الطبيب", allCities: "كل المحافظات", allServices: "كل الخدمات", clinic: "كشف حضوري", remote: "استشارة عن بُعد", searchButton: "ابحث الآن", assistant: "مساعد البحث الذكي", explore: "اكتشف خدماتنا", specialties: "تصفّح حسب التخصص", all: "جميع التخصصات", trusted: "خبراء رعاية مسجلون", suggested: "أطباء مقترحون لك", filters: "تصفية النتائج", allSpecs: "كل التخصصات", sort: "ترتيب حسب الأعلى تقييماً", registered: "ملف مسجل", exp: "سنة خبرة", book: "اطلب موعداً", profile: "الملف الشخصي", network: "شبكة رعاية محلية", nearby: "منشآت صحية قريبة منك", facilitiesText: "تعرّف على المراكز الطبية والعيادات المسجلة في منطقتك.", cta: "خطوة واحدة تفصلك عن رعاية أفضل", start: "ابدأ البحث", admin: "لوحة الإدارة", demo: "بيانات تجريبية", request: "طلب موعد", patient: "الاسم الكامل", phone: "رقم الهاتف", email: "البريد الإلكتروني (اختياري)", date: "التاريخ المفضل", note: "ملاحظة للمنشأة (اختياري)", send: "إرسال طلب الموعد", requestNote: "طلب الموعد لا يعني تأكيد الحجز. ستتواصل المنشأة لتأكيد الموعد.", waiting: "بانتظار مراجعة المنشأة", success: "تم إرسال طلبك بنجاح", requestId: "رقم الطلب", done: "حسناً", trackTitle: "تتبّع طلب الموعد", trackIntro: "أدخل رقم الطلب ورقم الهاتف المستخدم عند الإرسال.", trackAction: "عرض حالة الطلب", noRequest: "لم نجد طلباً بهذه البيانات. تحقق من رقم الطلب والهاتف.", status: "الحالة", requestedDate: "التاريخ المطلوب", provider: "مقدم الرعاية", pending: "بانتظار المراجعة", confirmed: "تم تأكيد الموعد", declined: "تعذّر تحديد الموعد", completed: "اكتملت الزيارة", assistantTitle: "مساعد البحث الذكي", assistantText: "صف ما تبحث عنه وسنطابقه مع ملفات مقدمي الرعاية المسجلين.", assistantRule: "يعتمد المساعد على بيانات المنصة المسجلة فقط. لا يقدم تشخيصاً أو نصائح علاجية ولا يخترع مقدمي رعاية.", assistantPlaceholder: "مثال: أبحث عن طبيب أطفال في إب", noMatch: "لم نجد مقدم رعاية مسجلاً يطابق هذا الطلب. جرّب تخصصاً أو محافظة أخرى.", matched: "هذه ملفات مقدمي الرعاية المسجلين التي تطابق بحثك:", adminTitle: "إدارة المنصة", adminSub: "إدارة بيانات التجربة على هذا الجهاز.", overview: "نظرة عامة", appointments: "طلبات المواعيد", addDoctor: "إضافة طبيب", addFacility: "إضافة منشأة", name: "الاسم", specialty: "التخصص", city: "المحافظة", area: "المنطقة", facility: "المنشأة", actions: "الإجراء", approve: "تأكيد", delete: "حذف", save: "حفظ", cancel: "إلغاء", localNotice: "لوحة الإدارة تجريبية ومحلية فقط، وليست نظاماً آمناً لإدارة سجلات المرضى الحقيقية.", noResults: "لم نعثر على نتائج مطابقة", broaden: "جرّب تغيير التخصص أو توسيع نطاق البحث.", clear: "مسح عوامل التصفية", requests: "طلبات بانتظار المراجعة", totalDoctors: "الأطباء المسجلون", totalFacilities: "المنشآت", phoneValidation: "يرجى إدخال رقم هاتف صالح.", joinDoctor: "سجّل كطبيب", mapTitle: "مواقع العيادات الموثقة", mapText: "تعرض الخريطة مواقع العيادات التي راجعها فريق المنصة ووافق عليها فقط.", approximate: "بانتظار مراجعة الموقع", verifiedMap: "عيادة موثقة من الفريق", providerApply: "طلب تسجيل طبيب", providerIntro: "أرسل بياناتك وموقع عيادتك. لن يظهر الملف في الدليل قبل مراجعة الفريق.", licenseRef: "مرجع الترخيص المهني", clinicName: "اسم العيادة أو المنشأة", bio: "نبذة مهنية", experience: "سنوات الخبرة", getLocation: "استخدم موقعي الحالي", latitude: "خط العرض", longitude: "خط الطول", locationRequired: "أدخل إحداثيات العيادة أو استخدم موقعك وأنت فيها.", applicationSent: "وصل طلبك للفريق للمراجعة.", applications: "طلبات تسجيل الأطباء", applicationPending: "بانتظار التحقق", applicationApproved: "تم التحقق", applicationDeclined: "مرفوض", verify: "تحقق وانشر", reject: "رفض الطلب", noApplications: "لا توجد طلبات تسجيل.", locationSafety: "استخدم موقع العيادة فقط. لا تضف مواقع المرضى أو منازلهم.", providerSafety: "بيانات هذا النموذج تجريبية ومحفوظة على هذا الجهاز؛ لا تدخل بيانات ترخيص أو اتصال حقيقية قبل ربط النظام الآمن." },
  en: { banner: "DEMO · Illustrative data, not real listings", home: "Home", doctors: "Doctors", facilities: "Facilities", track: "Track request", heroKicker: "Healthcare, closer to you", titleA: "The right doctor,", titleB: "in the right place.", heroText: "Find doctors and healthcare facilities in Yemen. Compare options and request an appointment with ease.", searchHead: "Find the care you need", searchHint: "Start with a specialty, doctor, or facility", search: "Specialty or doctor name", allCities: "All governorates", allServices: "All services", clinic: "In-person visit", remote: "Remote consultation", searchButton: "Search", assistant: "Smart search", explore: "Explore care", specialties: "Browse by specialty", all: "All specialties", trusted: "Registered care providers", suggested: "Doctors for you", filters: "Filter results", allSpecs: "All specialties", sort: "Sort by highest rated", registered: "Registered profile", exp: "years experience", book: "Request appointment", profile: "View profile", network: "Local care network", nearby: "Healthcare near you", facilitiesText: "Explore clinics and medical centers registered in your area.", cta: "Better care is one step away", start: "Start searching", admin: "Admin panel", demo: "DEMO DATA", request: "Appointment request", patient: "Full name", phone: "Phone number", email: "Email (optional)", date: "Preferred date", note: "Note for facility (optional)", send: "Send appointment request", requestNote: "A request is not a confirmed booking. The facility will contact you to confirm.", waiting: "Waiting for facility review", success: "Request sent successfully", requestId: "Request number", done: "Done", trackTitle: "Track appointment", trackIntro: "Enter your request number and the phone number used to submit it.", trackAction: "View request status", noRequest: "No request found. Check the request number and phone number.", status: "Status", requestedDate: "Requested date", provider: "Care provider", pending: "Awaiting review", confirmed: "Appointment confirmed", declined: "Unable to schedule", completed: "Visit completed", assistantTitle: "Smart search assistant", assistantText: "Describe what you need and we will match registered provider profiles.", assistantRule: "Search uses registered platform data only. It does not diagnose or give treatment advice, and it will not invent providers.", assistantPlaceholder: "For example: Find a pediatrician in Ibb", noMatch: "No registered provider matched that request. Try another specialty or governorate.", matched: "These registered provider profiles match your search:", adminTitle: "Platform management", adminSub: "Manage demo data saved on this device.", overview: "Overview", appointments: "Appointment requests", addDoctor: "Add doctor", addFacility: "Add facility", name: "Name", specialty: "Specialty", city: "Governorate", area: "Area", facility: "Facility", actions: "Action", approve: "Confirm", delete: "Delete", save: "Save", cancel: "Cancel", localNotice: "This demo admin panel is local only and is not suitable for real patient records.", noResults: "No matching results", broaden: "Try another specialty or broaden your search.", clear: "Clear filters", requests: "Requests awaiting review", totalDoctors: "Registered doctors", totalFacilities: "Facilities", phoneValidation: "Enter a valid phone number.", joinDoctor: "Join as a doctor", mapTitle: "Verified clinic locations", mapText: "Only clinic locations reviewed and approved by the platform team appear on this map.", approximate: "Pending location review", verifiedMap: "Team-verified clinic", providerApply: "Doctor registration request", providerIntro: "Submit your details and clinic location. Your profile stays out of the directory until reviewed.", licenseRef: "Professional license reference", clinicName: "Clinic or facility name", bio: "Professional bio", experience: "Years of experience", getLocation: "Use my current location", latitude: "Latitude", longitude: "Longitude", locationRequired: "Enter clinic coordinates or use your location while at the clinic.", applicationSent: "Your request is in the team review queue.", applications: "Doctor registration requests", applicationPending: "Awaiting verification", applicationApproved: "Verified", applicationDeclined: "Declined", verify: "Verify and publish", reject: "Decline request", noApplications: "No registration requests.", locationSafety: "Use the clinic location only. Do not add patient or home locations.", providerSafety: "This demo form stores data on this device only. Don’t enter real license or contact details until a secure backend is connected." },
};

function getSavedData(): DemoData {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    if (value) {
      const parsed: DemoData = JSON.parse(value);
      if (Array.isArray(parsed.doctors) && Array.isArray(parsed.facilities) && Array.isArray(parsed.appointments)) return { ...parsed, applications: Array.isArray(parsed.applications) ? parsed.applications : [] };
    }
  } catch { /* Fall back to the clearly labeled sample records. */ }
  return structuredClone(demoData);
}
function newId(prefix: string): string { return createLocalId(prefix); }
function phoneDigits(value: string): string { return value.replace(/\D/g, ""); }
function normalizeSearch(value: string): string {
  return value.toLocaleLowerCase().normalize("NFKD").replace(/[\u064B-\u065F\u0670\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه");
}
function statusText(status: AppointmentStatus, lang: Language): string {
  const keys: Record<AppointmentStatus, keyof typeof copy.ar> = { pending: "pending", confirmed: "confirmed", declined: "declined", done: "completed" };
  return copy[lang][keys[status]];
}

export default function HomePage() {
  const {lang,setLang}=useLanguage();
  const [data, setData] = useState<DemoData>(demoData);
  const [ready, setReady] = useState(false);
  const [directoryStatus, setDirectoryStatus] = useState<"loading"|"supabase"|"demo"|"error">("loading");
  const [query, setQuery] = useState("");
  const [city, setCity] = useState("");
  const [service, setService] = useState("");
  const [specialty, setSpecialty] = useState("");
  const [filterCity, setFilterCity] = useState("");
  const [sort, setSort] = useState("recommended");
  const [modal, setModal] = useState<Modal>(null);
  const [selectedDoctor, setSelectedDoctor] = useState<Doctor | null>(null);
  const [lastRequest, setLastRequest] = useState<Appointment | null>(null);
  const [lastApplication, setLastApplication] = useState<DoctorApplication | null>(null);
  const [trackId, setTrackId] = useState("");
  const [trackPhone, setTrackPhone] = useState("");
  const [tracked, setTracked] = useState<Appointment | null | "missing">(null);
  const [assistantQuery, setAssistantQuery] = useState("");
  const [assistantSubmitted, setAssistantSubmitted] = useState("");
  const [assistantAnswer, setAssistantAnswer] = useState<Doctor[] | "missing" | null>(null);
  const assistantChatRef = useRef<HTMLDivElement>(null);
  const [providerCoordinates, setProviderCoordinates] = useState<{ latitude: number; longitude: number } | null>(null);
  const [admin, setAdmin] = useState(false);
  const [adminTab, setAdminTab] = useState<AdminTab>("overview");
  const [toast, setToast] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const c = copy[lang];
  const rtl = lang === "ar";

  useEffect(() => { setData(getSavedData()); setReady(true); }, []);
  useEffect(() => {
    const client = createSupabaseBrowserClient();
    if (!client) { setDirectoryStatus("demo"); return; }
    const supabase = client as NonNullable<typeof client>;
    let active = true;
    let lastDirectoryLoad = 0;
    async function loadDirectory() {
      try {
        const [dr, fr, sr, rr] = await Promise.all([
          supabase.from("doctors").select("id,facility_id,full_name,specialty,governorate,area,bio,experience_years,published").eq("published", true),
          supabase.from("facilities").select("id,name,governorate,area,facility_type,published,latitude,longitude,location_verified").eq("published", true),
          supabase.from("services").select("doctor_id,service_type").eq("active", true),
          supabase.from("doctor_ratings").select("doctor_id,average_rating,review_count"),
        ]);
        if (!active) return;
        if (dr.error || fr.error || sr.error || rr.error) { setDirectoryStatus("error"); return; }
        const facilities: Facility[] = (fr.data ?? []).map((f: any) => ({ id:f.id,name:f.name,city:f.governorate,area:f.area,kind:f.facility_type,published:f.published,latitude:f.latitude??undefined,longitude:f.longitude??undefined,locationVerified:f.location_verified }));
        const services = new Map<string, ServiceType[]>();
        for (const r of sr.data ?? []) { const list=services.get(r.doctor_id)??[]; if(r.service_type==="clinic"||r.service_type==="telehealth")list.push(r.service_type);services.set(r.doctor_id,list); }
        const ratings = new Map((rr.data ?? []).map((r:any)=>[r.doctor_id,r]));
        const doctors: Doctor[] = (dr.data ?? []).map((d:any)=>{const rating=ratings.get(d.id) as {average_rating:number|string;review_count:number}|undefined;return {id:d.id,name:d.full_name,specialty:d.specialty,city:d.governorate,area:d.area,facilityId:d.facility_id,bio:d.bio??"",experience:d.experience_years??0,rating:Number(rating?.average_rating??0),reviews:Number(rating?.review_count??0),services:services.get(d.id)??[],published:d.published};});
        setData(current=>({...current,doctors,facilities}));setDirectoryStatus("supabase");
      } catch {
        if (active) setDirectoryStatus("error");
      }
    }
    const refreshDirectory = () => {
      if (document.visibilityState === "hidden" || Date.now() - lastDirectoryLoad < 1200) return;
      lastDirectoryLoad = Date.now();
      void loadDirectory();
    };
    void loadDirectory();
    lastDirectoryLoad = Date.now();
    window.addEventListener("focus", refreshDirectory);
    window.addEventListener("pageshow", refreshDirectory);
    document.addEventListener("visibilitychange", refreshDirectory);
    return()=>{active=false;window.removeEventListener("focus",refreshDirectory);window.removeEventListener("pageshow",refreshDirectory);document.removeEventListener("visibilitychange",refreshDirectory);};
  }, []);
  useEffect(() => { document.documentElement.lang = lang; document.documentElement.dir = rtl ? "rtl" : "ltr"; }, [lang, rtl]);
  useEffect(() => { if (ready) localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); }, [data, ready]);
  useEffect(() => { if (!toast) return; const id = window.setTimeout(() => setToast(""), 3000); return () => window.clearTimeout(id); }, [toast]);
  useEffect(() => { if (assistantAnswer) assistantChatRef.current?.scrollTo({ top: assistantChatRef.current.scrollHeight, behavior: "smooth" }); }, [assistantAnswer]);
  useEffect(() => {
    if (!modal && !admin) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") { setModal(null); setAdmin(false); }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => { document.body.style.overflow = previousOverflow; window.removeEventListener("keydown", onKeyDown); };
  }, [modal, admin]);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
    const selector = ".section, .facility-band, .cta, .specialty, .doctor-card, .facility-card";
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08, rootMargin: "0px 0px -5% 0px" });
    const reveal = (root: ParentNode) => root.querySelectorAll(selector).forEach(element => {
      if (!(element instanceof HTMLElement)) return;
      if (!element.classList.contains("reveal-on-scroll")) element.classList.add("reveal-on-scroll");
      if (!element.classList.contains("is-visible")) observer.observe(element);
    });
    const revealRestoredPage = () => {
      if (document.visibilityState === "hidden") return;
      window.requestAnimationFrame(() => {
        document.querySelectorAll(selector).forEach(element => {
          if (!(element instanceof HTMLElement)) return;
          element.classList.add("reveal-on-scroll");
          const bounds = element.getBoundingClientRect();
          if (bounds.top < window.innerHeight && bounds.bottom > 0) {
            element.classList.add("is-visible");
            observer.unobserve(element);
          } else if (!element.classList.contains("is-visible")) {
            observer.observe(element);
          }
        });
      });
    };
    reveal(document);
    const mutations = new MutationObserver(records => records.forEach(record => record.addedNodes.forEach(node => {
      if (node instanceof HTMLElement) {
        if (node.matches(selector) && !node.classList.contains("reveal-on-scroll")) { node.classList.add("reveal-on-scroll"); observer.observe(node); }
        reveal(node);
      }
    })));
    mutations.observe(document.querySelector("main") ?? document.body, { childList: true, subtree: true });
    window.addEventListener("pageshow", revealRestoredPage);
    window.addEventListener("popstate", revealRestoredPage);
    document.addEventListener("visibilitychange", revealRestoredPage);
    return () => {
      observer.disconnect();
      mutations.disconnect();
      window.removeEventListener("pageshow", revealRestoredPage);
      window.removeEventListener("popstate", revealRestoredPage);
      document.removeEventListener("visibilitychange", revealRestoredPage);
    };
  }, []);

  const allDoctors = data.doctors.filter(d => d.published);
  const results = useMemo(() => {
    let list = allDoctors.filter(d => {
      const facility = data.facilities.find(f => f.id === d.facilityId);
      const haystack = `${d.name} ${d.specialty} ${englishSpecialty[d.specialty] ?? ""} ${d.city} ${d.area} ${facility?.name ?? ""}`.toLocaleLowerCase();
      return (!query || haystack.includes(query.toLocaleLowerCase())) && (!city || d.city === city) && (!service || d.services.includes(service as ServiceType)) && (!specialty || d.specialty === specialty) && (!filterCity || d.city === filterCity);
    });
    if (sort === "rating") list = [...list].sort((a, b) => b.rating - a.rating);
    return list;
  }, [allDoctors, data.facilities, query, city, service, specialty, filterCity, sort]);

  function showToast(text: string) { setToast(text); }
  function openBooking(doctor: Doctor) { setSelectedDoctor(doctor); setModal("booking"); }
  function resetFilters() { setQuery(""); setCity(""); setService(""); setSpecialty(""); setFilterCity(""); }

  async function submitBooking(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedDoctor) return;
    const form = new FormData(event.currentTarget);
    const phone = String(form.get("phone") ?? "");
    if (phoneDigits(phone).length < 8 || phoneDigits(phone).length > 15) { showToast(c.phoneValidation); return; }
    const request: Appointment = {
      id: createLocalId("TH"), doctorId: selectedDoctor.id, patientName: String(form.get("patientName") ?? "").trim(), phone,
      email: String(form.get("email") ?? ""), date: String(form.get("date") ?? ""),
      service: String(form.get("service") ?? "clinic") as ServiceType, note: String(form.get("note") ?? ""), status: "pending",
    };
    const supabase = createSupabaseBrowserClient();
    if (supabase) {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { showToast(lang === "ar" ? "سجّل الدخول لإرسال طلب موعد محفوظ في المنصة." : "Sign in to submit an appointment request saved to the platform."); return; }
      const saved = await supabase.from("appointments").insert({ patient_id: user.id, doctor_id: selectedDoctor.id, patient_name: request.patientName, contact_phone: phone, contact_email: request.email || null, service_type: request.service, preferred_date: request.date, note: request.note, status: "pending" }).select("id").single();
      if (saved.error || !saved.data) { showToast(saved.error?.message ?? (lang === "ar" ? "تعذر حفظ الطلب." : "Could not save the request.")); return; }
      request.id = saved.data.id;
    }
    setData(current => ({ ...current, appointments: [request, ...current.appointments] }));
    setLastRequest(request); setModal("success");
  }

  function submitTracking(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found = data.appointments.find(a => a.id.toLowerCase() === trackId.trim().toLowerCase() && phoneDigits(a.phone) === phoneDigits(trackPhone));
    setTracked(found ?? "missing");
  }

  function submitAssistant(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = normalizeSearch(assistantQuery.trim());
    const specialtyAliases: Record<string, string[]> = {
      "طب الأطفال": ["اطفال", "طفل", "طفلي", "pediatric", "paediatric", "child", "children", "kids"],
      "طب القلب": ["قلب", "القلب", "cardio", "heart"],
      "الجلدية": ["جلديه", "جلد", "بشره", "derma", "skin"],
      "طب الأسنان": ["اسنان", "سنان", "dentist", "dental", "teeth", "tooth"],
      "طب الأسرة": ["اسره", "اسرتي", "family medicine", "family doctor"],
      "العظام": ["عظام", "عظم", "orthoped", "ortho", "bone"],
    };
    const chosenSpecialty = specialties.find(s => normalizeSearch(s).includes(text) || text.includes(normalizeSearch(s)) || (specialtyAliases[s] ?? []).some(alias => text.includes(normalizeSearch(alias))));
    const cityAliases: Record<string, string[]> = { "إب": ["إب", "ايب", "اب", "ibb"], "صنعاء": ["صنعاء", "sanaa", "sana'a", "sana’a"], "تعز": ["تعز", "taiz"], "عدن": ["عدن", "aden"] };
    const words = text.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
    const chosenCity = cities.find(value => (cityAliases[value] ?? [value]).some(alias => words.includes(normalizeSearch(alias))));
    let matches = allDoctors.filter(d => (!chosenSpecialty || d.specialty === chosenSpecialty) && (!chosenCity || d.city === chosenCity));
    if (!chosenSpecialty && !chosenCity) {
      const stopWords = new Set(["ابحث", "ابغى", "اريد", "محتاج", "احتاج", "دكتور", "طبيب", "عن", "في", "find", "need", "looking", "for", "doctor", "doctors", "please", "show", "me"].map(normalizeSearch));
      const terms = words.filter(token => token.length >= 3 && !stopWords.has(token));
      matches = terms.length ? allDoctors.filter(d => terms.some(token => normalizeSearch(`${d.name} ${d.specialty} ${d.city} ${d.area}`).includes(token))) : allDoctors;
    }
    setAssistantSubmitted(assistantQuery.trim());
    setAssistantAnswer(matches.length ? matches : "missing");
  }

  function changeStatus(id: string, status: AppointmentStatus) {
    setData(current => ({ ...current, appointments: current.appointments.map(a => a.id === id ? { ...a, status } : a) }));
  }
  function removeRecord(type: "doctor" | "facility" | "appointment", id: string) {
    if (!window.confirm(lang === "ar" ? "حذف هذا السجل من بيانات التجربة؟" : "Delete this demo record?")) return;
    setData(current => {
      if (type === "doctor") return { ...current, doctors: current.doctors.filter(d => d.id !== id) };
      if (type === "facility") return { ...current, facilities: current.facilities.filter(f => f.id !== id), doctors: current.doctors.filter(d => d.facilityId !== id) };
      return { ...current, appointments: current.appointments.filter(a => a.id !== id) };
    });
  }
  function addDoctor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const values = new FormData(event.currentTarget);
    const facilityId = String(values.get("facilityId")); const name = String(values.get("name")).trim();
    const doctor: Doctor = { id: newId("D"), name, specialty: String(values.get("specialty")), city: String(values.get("city")).trim(), area: String(values.get("area")).trim(), facilityId, bio: lang === "ar" ? "ملف توضيحي أُضيف إلى النسخة التجريبية." : "Demo profile added to this prototype.", experience: 0, rating: 5, reviews: 0, services: ["clinic"], published: true };
    setData(current => ({ ...current, doctors: [doctor, ...current.doctors] })); setAdminTab("doctors"); showToast(lang === "ar" ? "تمت إضافة الطبيب إلى بيانات التجربة." : "Doctor added to demo data.");
  }
  function addFacility(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const values = new FormData(event.currentTarget);
    const facility: Facility = { id: newId("F"), name: String(values.get("name")).trim(), city: String(values.get("city")).trim(), area: String(values.get("area")).trim(), kind: String(values.get("kind")).trim(), published: true };
    setData(current => ({ ...current, facilities: [facility, ...current.facilities] })); setAdminTab("facilities"); showToast(lang === "ar" ? "تمت إضافة المنشأة." : "Facility added.");
  }
  function useClinicLocation() {
    if (!navigator.geolocation) { showToast(lang === "ar" ? "المتصفح لا يدعم تحديد الموقع." : "This browser does not support location access."); return; }
    navigator.geolocation.getCurrentPosition(position => setProviderCoordinates({ latitude: Number(position.coords.latitude.toFixed(6)), longitude: Number(position.coords.longitude.toFixed(6)) }), () => showToast(lang === "ar" ? "تعذّر تحديد الموقع. أدخل الإحداثيات يدوياً." : "Could not get your location. Enter coordinates manually."), { enableHighAccuracy: true, timeout: 10000 });
  }
  async function submitDoctorApplication(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const latitude = Number(values.get("latitude")); const longitude = Number(values.get("longitude"));
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || latitude < 12 || latitude > 19 || longitude < 42 || longitude > 54) { showToast(c.locationRequired); return; }
    const application: DoctorApplication = {
      id: createLocalId("APP"), doctorName: String(values.get("doctorName")).trim(), specialty: String(values.get("specialty")),
      facilityName: String(values.get("facilityName")).trim(), city: String(values.get("city")).trim(), area: String(values.get("area")).trim(),
      phone: String(values.get("phone")).trim(), licenseReference: String(values.get("licenseReference")).trim(), bio: String(values.get("bio")).trim(),
      experience: Number(values.get("experience") || 0), services: ["clinic"], latitude, longitude, status: "pending", submittedAt: new Date().toISOString().slice(0, 10),
    };
    const supabase = createSupabaseBrowserClient();
    if (supabase) {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { showToast(lang === "ar" ? "سجّل الدخول لإرسال طلب تسجيل محفوظ في المنصة." : "Sign in to submit a doctor application saved to the platform."); return; }
      const saved = await supabase.from("doctor_applications").insert({ user_id: user.id, doctor_name: application.doctorName, specialty: application.specialty, facility_name: application.facilityName, governorate: application.city, area: application.area, contact_phone: application.phone, license_reference: application.licenseReference, bio: application.bio, experience_years: application.experience, latitude, longitude, status: "pending" }).select("id,submitted_at").single();
      if (saved.error || !saved.data) { showToast(saved.error?.message ?? (lang === "ar" ? "تعذر حفظ الطلب." : "Could not save the application.")); return; }
      application.id = saved.data.id;
      application.submittedAt = saved.data.submitted_at;
    }
    setData(current => ({ ...current, applications: [application, ...current.applications] }));
    setLastApplication(application); setProviderCoordinates(null); setModal("application-success");
    showToast(c.applicationSent);
  }
  function reviewApplication(id: string, status: ApplicationStatus) {
    setData(current => {
      const application = current.applications.find(a => a.id === id);
      if (!application || application.status !== "pending") return current;
      const applications = current.applications.map(a => a.id === id ? { ...a, status } : a);
      if (status !== "approved") return { ...current, applications };
      const existing = current.facilities.find(f => f.name === application.facilityName && f.city === application.city);
      const facilityId = existing?.id ?? newId("F");
      const approvedFacility: Facility = { id: facilityId, name: application.facilityName, city: application.city, area: application.area, kind: "عيادة", published: true, latitude: application.latitude, longitude: application.longitude, locationVerified: true };
      const doctor: Doctor = { id: newId("D"), name: application.doctorName, specialty: application.specialty, city: application.city, area: application.area, facilityId, bio: application.bio, experience: application.experience, rating: 0, reviews: 0, services: application.services, published: true };
      const facilities = existing ? current.facilities.map(f => f.id === facilityId ? approvedFacility : f) : [approvedFacility, ...current.facilities];
      return { ...current, applications, facilities, doctors: [doctor, ...current.doctors] };
    });
    showToast(status === "approved" ? (lang === "ar" ? "تم التحقق ونشر الطبيب وموقع العيادة." : "Doctor verified; profile and clinic published.") : c.applicationDeclined);
  }

  const activeDoctor = selectedDoctor;
  const facilityFor = (doctor: Doctor) => data.facilities.find(f => f.id === doctor.facilityId);
  const visibleFacilities = data.facilities.filter(f => f.published).slice(0, 3);
  const pendingCount = data.appointments.filter(a => a.status === "pending").length;
  const pendingApplicationCount = data.applications.filter(a => a.status === "pending").length;
  const mapLocations = data.facilities.filter(f => f.published && f.locationVerified === true && f.latitude !== undefined && f.longitude !== undefined).map(f => ({ id: f.id, name: f.name, city: f.city, area: f.area, kind: f.kind, latitude: f.latitude as number, longitude: f.longitude as number, verified: true }));
  const modalClose = () => { setModal(null); setTracked(null); };

  return <main className="min-h-screen">
        <div className="demo-ribbon"><i className="ribbon-dot" />{c.banner}</div>
    <SiteHeader/>

    <section className="hero" id="home"><div className="hero-copy"><div className="eyebrow">✦ &nbsp;{c.heroKicker}</div><h1>{c.titleA}<br/><em>{c.titleB}</em></h1><p>{c.heroText}</p><div className="trust-row"><span className="trust-dots"><i/><i/><i/></span><span>{lang === "ar" ? "يختارنا المرضى للوصول إلى الرعاية" : "Helping patients find the care they need"}</span><span className="stars">★★★★★</span></div></div><div className="hero-art reference-art"><div className="reference-arttop"><span className="reference-articon">✚</span><div><b>{lang === "ar" ? "رعاية أقرب إليك" : "Care closer to you"}</b><small>{lang === "ar" ? "ابدأ البحث حسب احتياجك" : "Start with what you need"}</small></div></div><div className="reference-minirow"><span>◎</span><div><strong>{lang === "ar" ? "اختر التخصص أو المدينة" : "Choose a specialty or city"}</strong><small>{lang === "ar" ? "إب · صنعاء · تعز · عدن" : "Ibb · Sanaa · Taiz · Aden"}</small></div></div><div className="reference-minirow"><span>✓</span><div><strong>{lang === "ar" ? "قارن واطلب موعداً" : "Compare and request a visit"}</strong><small>{lang === "ar" ? "كشف حضوري أو استشارة عن بُعد" : "In-person or remote consultation"}</small></div></div></div>
      <div className="search-box"><div className="search-top"><div><b>{c.searchHead}</b><small>{c.searchHint}</small></div><a className="ai-button" href="/ai">✦ &nbsp;{c.assistant}</a></div><form className="search-form" onSubmit={e => { e.preventDefault(); document.querySelector("#doctors")?.scrollIntoView({ behavior: "smooth" }); }}><label className="search-field"><span>⌕</span><input value={query} onChange={e => setQuery(e.target.value)} placeholder={c.search}/></label><label className="search-field"><span>⌖</span><select value={city} onChange={e => setCity(e.target.value)}><option value="">{c.allCities}</option>{cities.map(value => <option key={value}>{value}</option>)}</select></label><label className="search-field"><span>♡</span><select value={service} onChange={e => setService(e.target.value)}><option value="">{c.allServices}</option><option value="clinic">{c.clinic}</option><option value="telehealth">{c.remote}</option></select></label><button className="primary search-submit">{c.searchButton} <span>←</span></button></form></div>
    </section>

    <section className="section"><div className="section-head"><div><div className="kicker">{c.explore}</div><h2>{c.specialties}</h2></div><a className="text-link" href="#doctors">{c.all} ←</a></div><div className="specialty-grid">{specialties.map((value, index) => <button key={value} className="specialty" onClick={() => { setSpecialty(value); document.querySelector("#doctors")?.scrollIntoView({ behavior: "smooth" }); }}><span className="specialty-icon">{["♧", "♡", "✧", "☼", "✚", "⌁"][index]}</span><b>{lang === "ar" ? value : englishSpecialty[value]}</b><small>{allDoctors.filter(d => d.specialty === value).length} {lang === "ar" ? "أطباء" : "doctors"}</small></button>)}</div></section>

    <section className="section result-section" id="doctors"><div className="section-head"><div><div className="kicker">{c.trusted}</div><h2>{c.suggested}</h2></div><button className="filter-toggle" aria-expanded={filtersOpen} onClick={() => setFiltersOpen(open => !open)}>☷ &nbsp;{c.filters}</button></div><div className="result-layout"><aside className={`filters ${filtersOpen ? "mobile-open" : ""}`}><button className="filter-clear" onClick={resetFilters}>{c.clear}</button><h3>{c.filters}</h3><label>{c.specialty}</label><select value={specialty} onChange={e => setSpecialty(e.target.value)}><option value="">{c.allSpecs}</option>{specialties.map(value => <option key={value} value={value}>{lang === "ar" ? value : englishSpecialty[value]}</option>)}</select><label>{c.city}</label><select value={filterCity} onChange={e => setFilterCity(e.target.value)}><option value="">{c.allCities}</option>{cities.map(value => <option key={value}>{value}</option>)}</select><label>{lang === "ar" ? "نوع الخدمة" : "Service type"}</label><label className="check"><input type="checkbox" checked={service === "clinic"} onChange={e => setService(e.target.checked ? "clinic" : "")}/>{c.clinic}</label><label className="check"><input type="checkbox" checked={service === "telehealth"} onChange={e => setService(e.target.checked ? "telehealth" : "")}/>{c.remote}</label><label>{c.sort}</label><select value={sort} onChange={e => setSort(e.target.value)}><option value="recommended">{lang === "ar" ? "الأكثر ملاءمة" : "Recommended"}</option><option value="rating">{lang === "ar" ? "الأعلى تقييماً" : "Highest rated"}</option></select></aside><div><div className="provider-count" aria-live="polite" aria-atomic="true">{results.length} {lang === "ar" ? "طبيباً مسجلاً" : "registered providers"} · {directoryStatus === "supabase" ? (lang === "ar" ? "من قاعدة البيانات" : "from Supabase") : directoryStatus === "loading" ? (lang === "ar" ? "جارٍ تحميل الدليل…" : "Loading directory…") : directoryStatus === "error" ? (lang === "ar" ? "تعذّر الاتصال؛ نعرض بيانات تجريبية" : "Connection failed; showing demo data") : (lang === "ar" ? "بيانات تجريبية" : "Demo data")}</div><div className="doctor-grid" aria-live="polite">{results.map(doctor => <article className="doctor-card" key={doctor.id}><div className="doctor-card-head"><div className="initial-avatar">{doctor.name.slice(2, 4)}</div><div><h3>{doctor.name}</h3><div className="specialty-text">{lang === "ar" ? doctor.specialty : englishSpecialty[doctor.specialty] ?? doctor.specialty}</div></div><span className="rating">★ {doctor.rating.toFixed(1)} <small>({doctor.reviews})</small></span></div><span className="registered">✓ &nbsp;{c.registered}</span><div className="doctor-tags">{doctor.services.map(serviceType => <span className="doctor-tag" key={serviceType}>{serviceType === "clinic" ? c.clinic : c.remote}</span>)}</div><div className="doctor-location">⌖ &nbsp;{facilityFor(doctor)?.name ?? "—"} · {doctor.city}، {doctor.area}</div><p className="doctor-bio">{doctor.bio}</p><div className="card-foot"><span>✧ &nbsp;{doctor.experience} {c.exp}</span><span><a className="book-small" href={`/doctors/${doctor.id}`}>{c.profile}</a> &nbsp;<button className="book-small" onClick={() => openBooking(doctor)}>{c.book}</button></span></div></article>)}{results.length === 0 && <div className="empty"><b>{c.noResults}</b><p>{c.broaden}</p><button className="book-small" onClick={resetFilters}>{c.clear}</button></div>}</div></div></div></section>

    <section className="facility-band" id="facilities"><div className="facility-inner"><div><div className="kicker">{c.network}</div><h2>{c.nearby}</h2><p>{c.facilitiesText}</p></div><div className="facility-grid">{visibleFacilities.map((facility, index) => <article className="facility-card" key={facility.id}><span className="facility-symbol">{["✳", "＋", "⌂"][index % 3]}</span><span><b>{facility.name}</b><small>{facility.kind} · {facility.city}</small></span></article>)}</div></div></section>
    <section className="section map-section" id="clinic-map"><div className="section-head"><div><div className="kicker">{c.network}</div><h2>{c.mapTitle}</h2><p className="map-copy">{c.mapText}</p></div><div className="map-legend"><span><i className="pin-verified"/> {c.verifiedMap}</span></div></div><ClinicMap locations={mapLocations} emptyText={lang === "ar" ? "لا توجد عيادات موثقة على الخريطة حتى الآن." : "No verified clinics on the map yet."}/><p className="map-safety">ⓘ {c.locationSafety}</p></section>
    <section className="cta"><span className="cta-mark">✳</span><div><h2>{c.cta}</h2><p>{lang === "ar" ? "ابحث عن الطبيب المناسب واطلب موعدك بكل سهولة." : "Find the right doctor and request an appointment."}</p></div><button className="primary" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}>{c.start} ←</button></section>
    <footer><a className="brand" href="#home"><span className="brand-mark">✳</span><span>TELE<span className="brand-light">HEALTH</span></span></a><span>{lang === "ar" ? "منصة تجريبية لربط المرضى بمقدمي الرعاية في اليمن." : "A demo platform connecting patients and providers in Yemen."}</span><span>© TELE HEALTH 2026</span></footer>

    {modal && <div className="overlay" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget) modalClose(); }}><section className="dialog" role="dialog" aria-modal="true" aria-label={modal === "provider" ? c.providerApply : modal === "booking" ? c.request : modal === "tracking" ? c.trackTitle : modal === "assistant" ? c.assistantTitle : modal === "success" ? c.success : modal === "application-success" ? c.applicationSent : c.profile}><button className="close" onClick={modalClose} aria-label="Close">×</button>
      {modal === "profile" && activeDoctor && <><div className="kicker">{c.registered}</div><h2>{activeDoctor.name}</h2><div className="specialty-text">{lang === "ar" ? activeDoctor.specialty : englishSpecialty[activeDoctor.specialty]}</div><p className="dialog-intro">★ {activeDoctor.rating} ({activeDoctor.reviews}) · {activeDoctor.experience} {c.exp}<br/>⌖ {facilityFor(activeDoctor)?.name ?? "—"} · {activeDoctor.city}، {activeDoctor.area}</p><p className="dialog-intro">{activeDoctor.bio}</p><div className="registered">{activeDoctor.services.map(s => s === "clinic" ? c.clinic : c.remote).join(" · ")}</div><p/><button className="primary" onClick={() => openBooking(activeDoctor)}>{c.book} ←</button></>}
      {modal === "booking" && activeDoctor && <><div className="kicker">{c.request}</div><h2>{c.request}</h2><p className="dialog-intro">{lang === "ar" ? `أرسل طلباً إلى ${activeDoctor.name}. يبقى الطلب غير مؤكد حتى تراجعه المنشأة.` : `Send a request to ${activeDoctor.name}. The facility must review it before confirmation.`}</p><form className="form" onSubmit={submitBooking}><label>{c.patient}<input name="patientName" required autoComplete="name"/></label><div className="form-row"><label>{c.phone}<input name="phone" required inputMode="tel" pattern="[+0-9() -]{8,20}" placeholder="777 000 000"/></label><label>{c.email}<input name="email" type="email" autoComplete="email"/></label></div><div className="form-row"><label>{c.date}<input name="date" required type="date" min={new Date().toLocaleDateString("en-CA")}/></label><label>{lang === "ar" ? "نوع الخدمة" : "Service"}<select name="service">{activeDoctor.services.map(s => <option key={s} value={s}>{s === "clinic" ? c.clinic : c.remote}</option>)}</select></label></div><label>{c.note}<textarea name="note" rows={2}/></label><button className="primary">{c.send} ←</button><div className="safety">ⓘ {c.requestNote}</div></form></>}
      {modal === "success" && lastRequest && <div style={{ textAlign: "center" }}><div className="specialty-icon" style={{ margin: "0 auto 12px" }}>✓</div><h2>{c.success}</h2><p className="dialog-intro">{lastRequest.patientName} · {activeDoctor?.name}</p><div className="ticket"><small>{c.requestId}</small><b>{lastRequest.id}</b><span>{c.waiting}</span></div><p className="safety">{c.requestNote}</p><button className="primary" onClick={() => { setTrackId(lastRequest.id); setTrackPhone(lastRequest.phone); setTracked(null); setModal("tracking"); }}>{c.trackTitle}</button></div>}
      {modal === "provider" && <><div className="kicker">TELE HEALTH · {c.demo}</div><h2>{c.providerApply}</h2><p className="dialog-intro">{c.providerIntro}</p><form className="form" onSubmit={submitDoctorApplication}><div className="form-row"><label>{c.name}<input name="doctorName" required autoComplete="name"/></label><label>{c.specialty}<select name="specialty">{specialties.map(s => <option key={s} value={s}>{lang === "ar" ? s : englishSpecialty[s]}</option>)}</select></label></div><label>{c.licenseRef}<input name="licenseReference" required/></label><div className="form-row"><label>{c.clinicName}<input name="facilityName" required/></label><label>{c.phone}<input name="phone" required inputMode="tel" pattern="[+0-9() -]{8,20}"/></label></div><div className="form-row"><label>{c.city}<select name="city" required>{cities.map(value => <option key={value}>{value}</option>)}</select></label><label>{c.area}<input name="area" required/></label></div><label>{c.bio}<textarea name="bio" rows={2} required/></label><label>{c.experience}<input name="experience" type="number" min="0" max="70" defaultValue="0" required/></label><button type="button" className="secondary-location" onClick={useClinicLocation}>⌖ &nbsp;{c.getLocation}</button><div className="form-row"><label>{c.latitude}<input name="latitude" type="number" step="any" value={providerCoordinates?.latitude ?? ""} onChange={e => setProviderCoordinates(current => ({ latitude: Number(e.target.value), longitude: current?.longitude ?? 0 }))} required/></label><label>{c.longitude}<input name="longitude" type="number" step="any" value={providerCoordinates?.longitude ?? ""} onChange={e => setProviderCoordinates(current => ({ latitude: current?.latitude ?? 0, longitude: Number(e.target.value) }))} required/></label></div><p className="map-safety">ⓘ {c.locationSafety}</p><button className="primary">{c.save} ←</button><p className="safety">{c.providerSafety}</p></form></>}
      {modal === "application-success" && lastApplication && <div style={{ textAlign: "center" }}><div className="specialty-icon" style={{ margin: "0 auto 12px" }}>✓</div><h2>{c.applicationSent}</h2><div className="ticket"><small>{c.requestId}</small><b>{lastApplication.id}</b><span>{c.applicationPending}</span></div><p className="dialog-intro">{lastApplication.facilityName} · {lastApplication.city}</p><button className="primary" onClick={modalClose}>{c.done}</button></div>}
      {modal === "tracking" && <><div className="kicker">{c.track}</div><h2>{c.trackTitle}</h2><p className="dialog-intro">{c.trackIntro}</p><form className="form" onSubmit={submitTracking}><label>{c.requestId}<input value={trackId} onChange={e => setTrackId(e.target.value)} required placeholder="TH-123ABC"/></label><label>{c.phone}<input value={trackPhone} onChange={e => setTrackPhone(e.target.value)} required inputMode="tel"/></label><button className="primary">{c.trackAction}</button></form>{tracked === "missing" && <p className="dialog-intro" role="alert">{c.noRequest}</p>}{tracked && tracked !== "missing" && <div className="track-result"><b>{tracked.id} · {statusText(tracked.status, lang)}</b><div>{c.provider}: {data.doctors.find(d => d.id === tracked.doctorId)?.name ?? "—"}</div><div>{c.requestedDate}: {tracked.date}</div></div>}</>}
      {modal === "assistant" && <><div className="kicker">✦ {c.assistant}</div><h2>{c.assistantTitle}</h2><p className="dialog-intro">{c.assistantText}</p><div ref={assistantChatRef} className="assistant-chat" aria-live="polite"><div className="bubble bot">{lang === "ar" ? "أخبرني بالتخصص والمحافظة، وسأبحث في ملفات مقدمي الرعاية المسجلين." : "Tell me the specialty and governorate. I will search registered provider profiles."}</div><div className="bubble notice">ⓘ {c.assistantRule}</div>{assistantAnswer && <><div className="bubble user">{assistantSubmitted}</div><div className="bubble bot" role={assistantAnswer === "missing" ? "status" : undefined}>{assistantAnswer === "missing" ? c.noMatch : <>{c.matched}{assistantAnswer.map(d => <button className="ai-result" key={d.id} onClick={() => { setSelectedDoctor(d); setModal("profile"); }}>{d.name} · {lang === "ar" ? d.specialty : englishSpecialty[d.specialty]} · {d.city} &nbsp; ↙</button>)}</>}</div></>}</div><form className="ai-form" onSubmit={submitAssistant}><input aria-label={c.assistant} value={assistantQuery} onChange={e => setAssistantQuery(e.target.value)} required placeholder={c.assistantPlaceholder}/><button aria-label={c.searchButton} className="primary">⌕</button></form><div className="assistant-examples"><span>{lang === "ar" ? "جرّب:" : "Try:"}</span><button type="button" onClick={() => setAssistantQuery(lang === "ar" ? "أبحث عن طبيب أطفال في إب" : "Pediatrician in Ibb")}>{lang === "ar" ? "طبيب أطفال في إب" : "Pediatrician in Ibb"}</button><button type="button" onClick={() => setAssistantQuery(lang === "ar" ? "طبيبة جلدية في تعز" : "Dermatologist in Taiz")}>{lang === "ar" ? "جلدية في تعز" : "Dermatologist in Taiz"}</button></div></>}
    </section></div>}

    {admin && <div className="overlay" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget) setAdmin(false); }}><section className="dialog admin-dialog" role="dialog" aria-modal="true"><button className="close" onClick={() => setAdmin(false)} aria-label="Close">×</button><div className="admin-head"><div className="kicker">TELE HEALTH · {c.demo}</div><h2>{c.adminTitle}</h2><p>{c.adminSub}</p></div><div className="admin-tabs">{(["overview", "applications", "appointments", "doctors", "facilities"] as AdminTab[]).map(tab => <button key={tab} className={adminTab === tab ? "active" : ""} onClick={() => setAdminTab(tab)}>{tab === "overview" ? c.overview : tab === "applications" ? c.applications : tab === "appointments" ? c.appointments : tab === "doctors" ? c.doctors : c.facilities}{tab === "applications" && pendingApplicationCount > 0 ? ` · ${pendingApplicationCount}` : tab === "appointments" && pendingCount > 0 ? ` · ${pendingCount}` : ""}</button>)}</div><div className="admin-content">
      {adminTab === "overview" && <><div className="stats"><div><span>{c.totalDoctors}</span><b>{data.doctors.length}</b></div><div><span>{c.totalFacilities}</span><b>{data.facilities.length}</b></div><div><span>{c.appointments}</span><b>{data.appointments.length}</b></div><div><span>{c.requests}</span><b>{pendingCount}</b></div></div><h3>{c.appointments}</h3>{renderAppointmentTable(data.appointments.slice(0, 5), data, c, lang, changeStatus, removeRecord)}</>}
      {adminTab === "applications" && <>{renderApplicationTable(data.applications, c, lang, reviewApplication)}</>}
      {adminTab === "appointments" && <>{renderAppointmentTable(data.appointments, data, c, lang, changeStatus, removeRecord)}</>}
      {adminTab === "doctors" && <><div className="admin-row"><h3>{c.doctors} ({data.doctors.length})</h3></div><form className="form" onSubmit={addDoctor}><div className="form-row"><label>{c.name}<input name="name" required/></label><label>{c.specialty}<select name="specialty">{specialties.map(s => <option key={s} value={s}>{lang === "ar" ? s : englishSpecialty[s]}</option>)}</select></label></div><div className="form-row"><label>{c.city}<input name="city" required/></label><label>{c.area}<input name="area" required/></label></div><label>{c.facility}<select name="facilityId">{data.facilities.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}</select></label><button className="primary">＋ {c.addDoctor}</button></form><div style={{ height: 12 }}/>{renderDoctorTable(data.doctors, c, removeRecord)}</>}
      {adminTab === "facilities" && <><form className="form" onSubmit={addFacility}><div className="form-row"><label>{c.name}<input name="name" required/></label><label>{c.city}<input name="city" required/></label></div><div className="form-row"><label>{c.area}<input name="area" required/></label><label>{lang === "ar" ? "نوع المنشأة" : "Facility type"}<input name="kind" required/></label></div><button className="primary">＋ {c.addFacility}</button></form><div style={{ height: 12 }}/>{renderFacilityTable(data.facilities, c, removeRecord)}</>}
      <div className="notice">ⓘ {c.localNotice}</div>
    </div></section></div>}
    {toast && <div className="toast" role="status">{toast}</div>}
  </main>;
}

function renderAppointmentTable(items: Appointment[], data: DemoData, c: typeof copy.ar, lang: Language, change: (id: string, status: AppointmentStatus) => void, remove: (type: "doctor" | "facility" | "appointment", id: string) => void) {
  if (!items.length) return <p className="dialog-intro">{lang === "ar" ? "لا توجد طلبات مواعيد." : "No appointment requests."}</p>;
  return <div className="table-wrap"><table><thead><tr><th>{c.patient}</th><th>{c.doctors}</th><th>{c.date}</th><th>{c.status}</th><th>{c.actions}</th></tr></thead><tbody>{items.map(a => <tr key={a.id}><td><b>{a.patientName}</b><small>{a.phone}</small></td><td>{data.doctors.find(d => d.id === a.doctorId)?.name ?? "—"}</td><td>{a.date}</td><td><span className={`status ${a.status}`}>{statusText(a.status, lang)}</span></td><td>{a.status === "pending" ? <><button className="action" onClick={() => change(a.id, "confirmed")}>{c.approve}</button><button className="action danger" onClick={() => change(a.id, "declined")}>{lang === "ar" ? "تعذّر" : "Decline"}</button></> : <button className="action danger" onClick={() => remove("appointment", a.id)}>{c.delete}</button>}</td></tr>)}</tbody></table></div>;
}
function renderApplicationTable(items: DoctorApplication[], c: typeof copy.ar, lang: Language, review: (id: string, status: ApplicationStatus) => void) {
  if (!items.length) return <p className="dialog-intro">{c.noApplications}</p>;
  const statusLabel: Record<ApplicationStatus, string> = { pending: c.applicationPending, approved: c.applicationApproved, declined: c.applicationDeclined };
  return <div className="table-wrap"><table><thead><tr><th>{c.name}</th><th>{c.specialty}</th><th>{c.facility}</th><th>{c.city} / {c.area}</th><th>{c.licenseRef}</th><th>{c.status}</th><th>{c.actions}</th></tr></thead><tbody>{items.map(a => <tr key={a.id}><td><b>{a.doctorName}</b><small>{a.phone} · {a.id}</small></td><td>{lang === "ar" ? a.specialty : englishSpecialty[a.specialty] ?? a.specialty}</td><td>{a.facilityName}</td><td>{a.city} · {a.area}<small>{a.latitude.toFixed(4)}, {a.longitude.toFixed(4)}</small></td><td>{a.licenseReference}</td><td><span className={`status ${a.status}`}>{statusLabel[a.status]}</span></td><td>{a.status === "pending" ? <><button className="action" onClick={() => review(a.id, "approved")}>{c.verify}</button><button className="action danger" onClick={() => review(a.id, "declined")}>{c.reject}</button></> : <span>—</span>}</td></tr>)}</tbody></table></div>;
}
function renderDoctorTable(items: Doctor[], c: typeof copy.ar, remove: (type: "doctor" | "facility" | "appointment", id: string) => void) {
  return <div className="table-wrap"><table><thead><tr><th>{c.name}</th><th>{c.specialty}</th><th>{c.city}</th><th>{c.actions}</th></tr></thead><tbody>{items.map(d => <tr key={d.id}><td><b>{d.name}</b><small>{d.id}</small></td><td>{d.specialty}</td><td>{d.city}</td><td><button className="action danger" onClick={() => remove("doctor", d.id)}>{c.delete}</button></td></tr>)}</tbody></table></div>;
}
function renderFacilityTable(items: Facility[], c: typeof copy.ar, remove: (type: "doctor" | "facility" | "appointment", id: string) => void) {
  return <div className="table-wrap"><table><thead><tr><th>{c.name}</th><th>{c.city}</th><th>{c.area}</th><th>{c.actions}</th></tr></thead><tbody>{items.map(f => <tr key={f.id}><td><b>{f.name}</b><small>{f.kind}</small></td><td>{f.city}</td><td>{f.area}</td><td><button className="action danger" onClick={() => remove("facility", f.id)}>{c.delete}</button></td></tr>)}</tbody></table></div>;
}











