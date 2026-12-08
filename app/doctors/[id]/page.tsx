"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import type { FormEvent } from "react";
import { useEffect, useState } from "react";
import SiteHeader from "@/app/components/site-header";
import { useLanguage } from "@/app/components/language-provider";
import { demoData } from "@/lib/demo-data";
import type { DemoData } from "@/lib/types";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { createLocalId } from "@/lib/local-id";

const storageKey = "tele-health-demo-v3";
const specialties: Record<string, string> = { "طب الأطفال": "Pediatrics", "طب القلب": "Cardiology", "الجلدية": "Dermatology", "طب الأسنان": "Dentistry", "طب الأسرة": "Family medicine", "العظام": "Orthopedics" };
const cities: Record<string, string> = { "إب": "Ibb", "صنعاء": "Sana'a", "تعز": "Taiz", "عدن": "Aden" };
type Doctor = { id: string; name: string; specialty: string; city: string; area: string; bio: string; experience: number; rating: number; reviews: number; services: string[]; facilityName: string };
type Review = { id: string; reviewer_name: string; rating: number; comment: string; created_at: string };
type EligibleVisit = { id: string; preferred_date: string };

export default function DoctorProfilePage() {
  const { lang } = useLanguage();
  const en = lang === "en";
  const tx = (ar: string, english: string) => en ? english : ar;
  const params = useParams<{ id: string }>();
  const id = params?.id;
  const sample = demoData.doctors.find((item) => item.id === id && item.published);
  const sampleFacility = sample ? demoData.facilities.find((item) => item.id === sample.facilityId) : undefined;
  const [doctor, setDoctor] = useState<Doctor | null>(sample ? { id: sample.id, name: sample.name, specialty: sample.specialty, city: sample.city, area: sample.area, bio: sample.bio, experience: sample.experience, rating: sample.rating, reviews: sample.reviews, services: sample.services, facilityName: sampleFacility?.name ?? "" } : null);
  const [loading, setLoading] = useState(true);
  const [isLive, setIsLive] = useState(false);
  const [sent, setSent] = useState(false);
  const [bookingError, setBookingError] = useState("");
  const [bookingBusy, setBookingBusy] = useState(false);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [eligibleVisits, setEligibleVisits] = useState<EligibleVisit[]>([]);
  const [hasCompletedVisits, setHasCompletedVisits] = useState(false);
  const [selectedVisit, setSelectedVisit] = useState("");
  const [reviewerName, setReviewerName] = useState("");
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [reviewSent, setReviewSent] = useState(false);
  const [reviewError, setReviewError] = useState("");
  const [reviewBusy, setReviewBusy] = useState(false);
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      const db = createSupabaseBrowserClient();
      if (!db || !id) { setLoading(false); return; }
      const result = await db.from("doctors").select("id,full_name,specialty,governorate,area,bio,experience_years,facility_id,published").eq("id", id).eq("published", true).maybeSingle();
      if (!active) return;
      if (result.error) { setLoading(false); return; }
      if (result.data) {
        const [facility, services, doctorRating, publicReviews, auth] = await Promise.all([
          db.from("facilities").select("name").eq("id", result.data.facility_id).maybeSingle(),
          db.from("services").select("service_type").eq("doctor_id", id).eq("active", true),
          db.from("doctor_ratings").select("average_rating,review_count").eq("doctor_id", id).maybeSingle(),
          db.from("reviews").select("id,reviewer_name,rating,comment,created_at").eq("doctor_id", id).eq("published", true).order("created_at", { ascending: false }),
          db.auth.getUser(),
        ]);
        if (!active) return;
        setDoctor({ id: result.data.id, name: result.data.full_name, specialty: result.data.specialty, city: result.data.governorate, area: result.data.area, bio: result.data.bio ?? "", experience: result.data.experience_years ?? 0, rating: Number(doctorRating.data?.average_rating ?? 0), reviews: Number(doctorRating.data?.review_count ?? 0), services: (services.data ?? []).map((item) => item.service_type), facilityName: facility.data?.name ?? "" });
        setReviews((publicReviews.data ?? []) as Review[]);
        const user = auth.data.user;
        setSignedIn(Boolean(user));
        if (user) {
          const [profile, appointments, ownReviews] = await Promise.all([
            db.from("profiles").select("full_name").eq("id", user.id).maybeSingle(),
            db.from("appointments").select("id,preferred_date").eq("patient_id", user.id).eq("doctor_id", id).eq("status", "done").order("preferred_date", { ascending: false }),
            db.from("reviews").select("appointment_id").eq("patient_id", user.id).eq("doctor_id", id),
          ]);
          if (!active) return;
          if (profile.error || appointments.error || ownReviews.error) {
            setReviewError(tx("تعذر تحميل المواعيد المكتملة للتقييم. تحقق من سياسات مراجعات Supabase.", "Could not load completed visits for review. Check the Supabase review policies."));
          } else {
            setReviewerName(profile.data?.full_name ?? "");
            const completedVisits = appointments.data ?? [];
            setHasCompletedVisits(completedVisits.length > 0);
            const alreadyReviewed = new Set((ownReviews.data ?? []).map((review) => review.appointment_id));
            const eligible = completedVisits.filter((visit) => !alreadyReviewed.has(visit.id)) as EligibleVisit[];
            setEligibleVisits(eligible);
            setSelectedVisit(eligible[0]?.id ?? "");
          }
        }
        setIsLive(true);
      }
      setLoading(false);
    }
    void load();
    const refreshWhenReturning = () => { if (document.visibilityState === "visible") void load(); };
    window.addEventListener("focus", refreshWhenReturning);
    document.addEventListener("visibilitychange", refreshWhenReturning);
    return () => {
      active = false;
      window.removeEventListener("focus", refreshWhenReturning);
      document.removeEventListener("visibilitychange", refreshWhenReturning);
    };
  }, [id]);

  async function requestAppointment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!doctor) return;
    setBookingError("");
    setBookingBusy(true);
    const form = new FormData(event.currentTarget);
    const appointment = {
      id: createLocalId("TH"), doctorId: doctor.id,
      patientName: String(form.get("patientName")).trim(), phone: String(form.get("phone")).trim(),
      email: "", date: String(form.get("date")), service: String(form.get("service")) as "clinic" | "telehealth",
      note: "", status: "pending" as const,
    };
    const db = createSupabaseBrowserClient();
    if (db) {
      const { data: { user }, error: authError } = await db.auth.getUser();
      if (authError || !user) { setBookingBusy(false); setBookingError(tx("سجّل الدخول لإرسال طلب الموعد إلى الطبيب.", "Sign in to send the appointment request to this doctor.")); return; }
      const saved = await db.from("appointments").insert({ patient_id: user.id, doctor_id: doctor.id, patient_name: appointment.patientName, contact_phone: appointment.phone, contact_email: user.email ?? null, preferred_date: appointment.date, service_type: appointment.service, note: "", status: "pending" }).select("id").single();
      setBookingBusy(false);
      if (saved.error || !saved.data) { setBookingError(saved.error?.message ?? tx("تعذر حفظ طلب الموعد.", "Could not save the appointment request.")); return; }
      setSent(true);
      return;
    }
    let data: DemoData = structuredClone(demoData);
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) { const parsed = JSON.parse(saved); data = { ...data, ...parsed, appointments: Array.isArray(parsed.appointments) ? parsed.appointments : [] }; }
    } catch { /* Keep the built-in demo data when saved data is invalid. */ }
    data.appointments = [appointment, ...data.appointments];
    localStorage.setItem(storageKey, JSON.stringify(data));
    setBookingBusy(false);
    setSent(true);
  }

  async function submitReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const db = createSupabaseBrowserClient();
    if (!db || !doctor) { setReviewError(tx("التقييم متاح بعد ربط قاعدة البيانات.", "Reviews require a connected database.")); return; }
    setReviewBusy(true); setReviewError(""); setReviewSent(false);
    const { data: { user }, error: authError } = await db.auth.getUser();
    if (authError || !user) { setReviewBusy(false); setReviewError(tx("سجّل الدخول لإرسال تقييمك.", "Sign in to submit your review.")); return; }
    const submitted = await db.from("reviews").insert({ doctor_id: doctor.id, patient_id: user.id, reviewer_name: reviewerName.trim(), appointment_id: selectedVisit, rating, comment: comment.trim(), published: true }).select("id,reviewer_name,rating,comment,created_at").single();
    setReviewBusy(false);
    if (submitted.error || !submitted.data) { setReviewError(submitted.error?.message ?? tx("تعذر حفظ التقييم.", "Could not save the review.")); return; }
    setReviews((items) => [submitted.data as Review, ...items]);
    setEligibleVisits((items) => items.filter((visit) => visit.id !== selectedVisit));
    setComment(""); setReviewSent(true);
    const updatedRating = await db.from("doctor_ratings").select("average_rating,review_count").eq("doctor_id", doctor.id).maybeSingle();
    if (updatedRating.data) {
      const updatedSummary = updatedRating.data;
      setDoctor((current) => current ? { ...current, rating: Number(updatedSummary.average_rating ?? 0), reviews: Number(updatedSummary.review_count ?? 0) } : current);
    }
  }

  const dateText = (value: string) => {
    const date = new Date(value.length === 10 ? value + "T12:00:00" : value);
    return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat(en ? "en" : "ar", { dateStyle: "medium" }).format(date);
  };

  return <main className="care-page" dir={en ? "ltr" : "rtl"}>
    <SiteHeader />
    <section className="care-content">
      <Link href="/#doctors" className="text-link">{en ? "← Back to doctors" : "→ العودة إلى الأطباء"}</Link>
      {loading ? <p className="admin-empty">{tx("جارٍ تحميل ملف الطبيب…", "Loading doctor profile…")}</p> : !doctor ? <div className="ai-guidance-result"><h1>{tx("لم يتم العثور على الطبيب", "Doctor not found")}</h1><p>{tx("قد يكون الملف غير منشور أو أن الرابط غير صحيح.", "This profile may be unpublished or the link may be incorrect.")}</p><Link className="primary" href="/">{tx("العودة للرئيسية", "Back to home")}</Link></div> : <>
        <article className="doctor-profile"><div className="profile-avatar">{doctor.name.replace("د. ", "").slice(0, 1)}</div><div><div className="kicker">{isLive ? tx("ملف الطبيب", "DOCTOR PROFILE") : tx("ملف طبيب تجريبي", "DEMO DOCTOR PROFILE")}</div><h1>{doctor.name}</h1><p>{en ? specialties[doctor.specialty] ?? doctor.specialty : doctor.specialty} · {en ? cities[doctor.city] ?? doctor.city : doctor.city} · {doctor.area}</p><p>{doctor.experience} {tx("سنة خبرة", "years of experience")} · ★ {doctor.rating ? doctor.rating.toFixed(1) : tx("لا توجد تقييمات", "No ratings yet")}{doctor.reviews ? " (" + doctor.reviews + ")" : ""}</p></div></article>
        <section className="ai-guidance-result"><h2>{tx("نبذة مهنية", "About")}</h2><p>{doctor.bio}</p>{doctor.facilityName && <p><b>{tx("المنشأة", "Facility")}:</b> {doctor.facilityName} · {en ? cities[doctor.city] ?? doctor.city : doctor.city} · {doctor.area}</p>}<p>{tx("الخدمات", "Services")}: {doctor.services.map((service) => service === "clinic" ? tx("زيارة في العيادة", "Clinic visit") : tx("استشارة عن بُعد", "Telehealth")).join(" · ")}</p></section>
        <section className="ai-step" id="appointment"><h2>{tx("طلب موعد", "Request an appointment")}</h2>{sent ? <div role="status"><b>{tx("تم إرسال طلب الموعد إلى الطبيب", "Appointment request sent to the doctor")}</b><p>{tx("سيظهر الطلب في لوحة الطبيب لمراجعته.", "The request will appear in the doctor's dashboard for review.")}</p><Link href="/dashboard" className="text-link">{tx("عرض لوحة الحساب", "View account dashboard")}</Link></div> : <form className="form join-form" onSubmit={requestAppointment}><div className="form-row"><label>{tx("الاسم", "Name")}<input name="patientName" required autoComplete="name" /></label><label>{tx("رقم الهاتف", "Phone number")}<input name="phone" required inputMode="tel" /></label></div><div className="form-row"><label>{tx("التاريخ المفضل", "Preferred date")}<input name="date" type="date" required min={new Date().toISOString().slice(0, 10)} /></label><label>{tx("نوع الموعد", "Appointment type")}<select name="service"><option value="clinic">{tx("زيارة في العيادة", "Clinic visit")}</option>{doctor.services.includes("telehealth") && <option value="telehealth">{tx("استشارة عن بُعد", "Telehealth")}</option>}</select></label></div>{bookingError && <p className="review-error" role="alert">{bookingError}</p>}<button className="primary" disabled={bookingBusy}>{bookingBusy ? tx("جارٍ الإرسال…", "Sending…") : tx("إرسال طلب الموعد", "Request appointment")} {en ? "→" : "←"}</button><p className="safety">{isLive ? tx("سيُحفظ الطلب في المنصة ويظهر للطبيب المختص.", "The request is saved to the platform and shown to this doctor.") : tx("بيانات العرض التجريبية تحفظ محلياً فقط.", "Demo information is stored in this browser only.")}</p></form>}</section>
        <section className="doctor-reviews">
          <div className="doctor-reviews-heading"><div><div className="kicker">{tx("آراء المرضى", "PATIENT REVIEWS")}</div><h2>{tx("ماذا قال الآخرون", "What patients say")}</h2></div><span className="doctor-review-average">★ {doctor.rating.toFixed(1)} <small>({doctor.reviews})</small></span></div>
          {reviews.length ? <div className="doctor-review-list">{reviews.map((review) => <article className="doctor-review-card" key={review.id}><div className="doctor-review-card-head"><b>{review.reviewer_name}</b><span aria-label={tx("التقييم", "Rating") + ": " + review.rating + "/5"}>{"★".repeat(review.rating)}<span className="review-star-muted">{"★".repeat(5 - review.rating)}</span></span></div><p>{review.comment}</p><small>{dateText(review.created_at)}</small></article>)}</div> : <p className="dashboard-empty">{tx("لا توجد تعليقات منشورة بعد. كن أول من يشارك تجربته بعد زيارة مكتملة.", "No reviews yet. Be the first to share your experience after a completed visit.")}</p>}
          <div className="review-compose">
            <h3>{tx("شارك تجربتك", "Share your experience")}</h3>
            {reviewSent && <p className="review-success" role="status">{tx("شكراً لك، تم نشر تقييمك.", "Thank you. Your review has been published.")}</p>}
            {reviewError && <p className="review-error" role="alert">{reviewError}</p>}
            {!signedIn ? <p>{tx("سجّل الدخول لتقييم الطبيب بعد موعد مكتمل.", "Sign in to review this doctor after a completed appointment.")} <Link href="/auth" className="text-link">{tx("تسجيل الدخول", "Sign in")}</Link></p> : eligibleVisits.length > 0 ? <form className="form review-form" onSubmit={submitReview}>
              <label>{tx("اسم العرض", "Display name")}<input value={reviewerName} onChange={(event) => setReviewerName(event.target.value)} required maxLength={100} /></label>
              <label>{tx("الموعد المكتمل", "Completed appointment")}<select value={selectedVisit} onChange={(event) => setSelectedVisit(event.target.value)} required>{eligibleVisits.map((visit) => <option value={visit.id} key={visit.id}>{dateText(visit.preferred_date)}</option>)}</select></label>
              <fieldset className="review-rating"><legend>{tx("تقييمك", "Your rating")}</legend><div role="radiogroup" aria-label={tx("التقييم من خمس نجوم", "Rating out of five stars")}>{[1, 2, 3, 4, 5].map((value) => <button key={value} type="button" role="radio" aria-checked={rating === value} aria-label={value + " / 5"} className={value <= rating ? "star-active" : ""} onClick={() => setRating(value)}>★</button>)}</div></fieldset>
              <label>{tx("تعليقك", "Your comment")}<textarea value={comment} onChange={(event) => setComment(event.target.value)} minLength={3} maxLength={1200} rows={4} required /></label>
              <button className="primary" disabled={reviewBusy || !selectedVisit}>{reviewBusy ? tx("جارٍ النشر…", "Publishing…") : tx("نشر التقييم", "Post review")} {en ? "→" : "←"}</button>
            </form> : <p>{hasCompletedVisits ? tx("لقد أرسلت تقييماً لكل مواعيدك المكتملة مع هذا الطبيب.", "You have already reviewed all completed appointments with this doctor.") : tx("يمكنك التقييم بعد أن يحدد الطبيب حالة موعدك كمكتمل.", "You can leave a review after the doctor marks your appointment complete.")}</p>}
          </div>
        </section>
      </>}
    </section>
  </main>;
}
