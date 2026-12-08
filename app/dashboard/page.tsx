"use client";

import SiteHeader from "@/app/components/site-header";
import { useLanguage } from "@/app/components/language-provider";
import Link from "next/link";
import { useEffect, useState } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

type Profile = { id: string; full_name: string; role: "patient" | "provider" | "admin"; phone: string | null };
type Doctor = { id: string; full_name: string; specialty: string; published: boolean; facility_id: string; governorate: string; area: string };
type PatientDoctor = { id: string; full_name: string; specialty: string };
type Facility = { id: string; name: string; governorate: string; area: string; facility_type: string };
type DoctorApplication = { id: string; status: string; submitted_at: string; facility_name: string };
type Appointment = { id: string; patient_name: string; contact_phone: string; contact_email: string | null; doctor_id: string; preferred_date: string; service_type: "clinic" | "telehealth"; note: string; status: "pending" | "confirmed" | "declined" | "done" };
function localDateKey() { const date = new Date(); return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`; }

export default function Dashboard() {
  const { lang } = useLanguage();
  const en = lang === "en";
  const [profile, setProfile] = useState<Profile | null>(null);
  const [patientAppointments, setPatientAppointments] = useState<Appointment[]>([]);
  const [patientDoctors, setPatientDoctors] = useState<PatientDoctor[]>([]);
  const [applications, setApplications] = useState<DoctorApplication[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [upcomingAppointments, setUpcomingAppointments] = useState<Appointment[]>([]);
  const [doctorWorkspace, setDoctorWorkspace] = useState(false);
  const [refreshIndex, setRefreshIndex] = useState(0);
  const [busyAppointment, setBusyAppointment] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    async function load() {
      try {
        const db = createSupabaseBrowserClient();
        if (!db) {
          if (alive) { setError(en ? "Supabase is not configured." : "إعداد Supabase غير متوفر."); setLoading(false); }
          return;
        }
        const { data: { user }, error: authError } = await db.auth.getUser();
        if (authError || !user) { window.location.replace("/auth"); return; }
        const result = await db.from("profiles").select("id,full_name,role,phone").eq("id", user.id).single();
        if (result.error) throw result.error;
        if (!alive) return;
        const currentProfile = result.data as Profile;
        if (currentProfile.role === "patient" || currentProfile.role === "admin") {
          const patientResponse = await db.from("appointments")
            .select("id,preferred_date,status,service_type,patient_name,contact_phone,contact_email,doctor_id,note")
            .eq("patient_id", user.id)
            .order("preferred_date", { ascending: true });
          if (patientResponse.error) throw patientResponse.error;
          const patientRows = (patientResponse.data ?? []) as Appointment[];
          const patientDoctorIds = Array.from(new Set(patientRows.map((appointment) => appointment.doctor_id)));
          let patientDoctorRows: PatientDoctor[] = [];
          if (patientDoctorIds.length) {
            const patientDoctorResponse = await db.from("doctors").select("id,full_name,specialty").in("id", patientDoctorIds);
            if (patientDoctorResponse.error) throw patientDoctorResponse.error;
            patientDoctorRows = (patientDoctorResponse.data ?? []) as PatientDoctor[];
          }
          if (alive) { setPatientAppointments(patientRows); setPatientDoctors(patientDoctorRows); }
        }
        const [applicationResponse, doctorResponse] = await Promise.all([
          db.from("doctor_applications").select("id,status,submitted_at,facility_name").eq("user_id", user.id).order("submitted_at", { ascending: false }),
          db.from("doctors").select("id,full_name,specialty,published,facility_id,governorate,area").eq("user_id", user.id),
        ]);
        if (applicationResponse.error) throw applicationResponse.error;
        if (doctorResponse.error) throw doctorResponse.error;
        const doctorRows = (doctorResponse.data ?? []) as Doctor[];
        const applicationRows = (applicationResponse.data ?? []) as DoctorApplication[];
        const hasDoctorWorkspace = currentProfile.role === "provider" || doctorRows.length > 0 || applicationRows.length > 0;
        setDoctorWorkspace(hasDoctorWorkspace);
        setProfile({ ...currentProfile, role: currentProfile.role === "admin" ? "admin" : hasDoctorWorkspace ? "provider" : currentProfile.role });

        if (hasDoctorWorkspace) {
          const doctorIds = doctorRows.map((doctor) => doctor.id);
          const facilityIds = Array.from(new Set(doctorRows.map((doctor) => doctor.facility_id)));
          let facilityRows: Facility[] = [];
          if (facilityIds.length) {
            const facilityResponse = await db.from("facilities").select("id,name,governorate,area,facility_type").in("id", facilityIds);
            if (facilityResponse.error) throw facilityResponse.error;
            facilityRows = (facilityResponse.data ?? []) as Facility[];
          }
          let appointmentRows: Appointment[] = [];
          if (doctorIds.length) {
            const appointmentResponse = await db.from("appointments")
              .select("id,patient_name,contact_phone,contact_email,doctor_id,preferred_date,service_type,note,status")
              .in("doctor_id", doctorIds)
              .order("preferred_date", { ascending: true });
            if (appointmentResponse.error) throw appointmentResponse.error;
            appointmentRows = (appointmentResponse.data ?? []) as Appointment[];
            const today = localDateKey();
            appointmentRows.sort((a, b) => {
              const aUpcoming = a.preferred_date >= today, bUpcoming = b.preferred_date >= today;
              if (aUpcoming !== bUpcoming) return aUpcoming ? -1 : 1;
              return aUpcoming ? a.preferred_date.localeCompare(b.preferred_date) : b.preferred_date.localeCompare(a.preferred_date);
            });
          }
          if (alive) {
            setApplications(applicationRows);
            setDoctors(doctorRows);
            setFacilities(facilityRows);
            setUpcomingAppointments(appointmentRows);
          }
        }
      } catch (cause) {
        if (alive) setError(cause instanceof Error ? cause.message : (en ? "Could not load dashboard data." : "تعذر تحميل بيانات لوحة التحكم."));
      } finally {
        if (alive) setLoading(false);
      }
    }
    void load();
    const refreshWhenReturning = () => {
      if (document.visibilityState === "visible") setRefreshIndex((value) => value + 1);
    };
    window.addEventListener("focus", refreshWhenReturning);
    window.addEventListener("pageshow", refreshWhenReturning);
    document.addEventListener("visibilitychange", refreshWhenReturning);
    return () => {
      alive = false;
      window.removeEventListener("focus", refreshWhenReturning);
      window.removeEventListener("pageshow", refreshWhenReturning);
      document.removeEventListener("visibilitychange", refreshWhenReturning);
    };
  }, [en, refreshIndex]);

  useEffect(() => {
    if (profile?.role !== "provider" && !doctorWorkspace) return;
    const timer = window.setInterval(() => setRefreshIndex((value) => value + 1), 30000);
    return () => window.clearInterval(timer);
  }, [profile?.role, doctorWorkspace]);

  async function updateAppointment(id: string, status: "confirmed" | "declined" | "done") {
    const db = createSupabaseBrowserClient();
    if (!db) return;
    setBusyAppointment(id);
    setError("");
    try {
      const result = await db.from("appointments").update({ status }).eq("id", id).select("id").single();
      if (result.error || !result.data) { setError(result.error?.message ?? (en ? "This appointment could not be updated. Check the doctor account link and appointment permissions." : "تعذر تحديث الموعد. تحقق من ربط حساب الطبيب وصلاحيات المواعيد.")); return; }
      setUpcomingAppointments((items) => items
        .map((item) => item.id === id ? { ...item, status } : item));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : (en ? "Could not update the appointment." : "تعذر تحديث الموعد."));
    } finally {
      setBusyAppointment("");
    }
  }

  const roleName = profile?.role === "admin" ? (en ? "Administrator" : "مدير النظام") : profile?.role === "provider" ? (en ? "Care provider" : "مقدم رعاية") : (en ? "Patient" : "مريض");
  const doctorById = new Map(doctors.map((doctor) => [doctor.id, doctor]));
  const patientDoctorById = new Map(patientDoctors.map((doctor) => [doctor.id, doctor]));
  const facilityById = new Map(facilities.map((facility) => [facility.id, facility]));
  const pendingCount = upcomingAppointments.filter((appointment) => appointment.status === "pending").length;
  const confirmedCount = upcomingAppointments.filter((appointment) => appointment.status === "confirmed").length;
  const dateText = (value: string) => {
    const date = new Date(value.length === 10 ? value + "T12:00:00" : value);
    return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat(en ? "en" : "ar", { dateStyle: "full" }).format(date);
  };
  const statusText = (status: string) => ({ pending: en ? "Awaiting review" : "بانتظار المراجعة", confirmed: en ? "Confirmed" : "مؤكد", declined: en ? "Declined" : "مرفوض", done: en ? "Completed" : "مكتمل" }[status] ?? status);
  const todayKey = localDateKey();
  const upcomingPatientAppointments = patientAppointments.filter((appointment) => appointment.preferred_date >= todayKey);
  const previousPatientAppointments = patientAppointments.filter((appointment) => appointment.preferred_date < todayKey).slice().reverse();
  const patientAppointmentCard = (appointment: Appointment) => {
    const doctor = patientDoctorById.get(appointment.doctor_id);
    return <article className="review-card personal-appointment-card" key={appointment.id}>
      <div><b>{doctor?.full_name ?? (en ? "Doctor" : "الطبيب")}</b><span>{doctor?.specialty ?? ""}</span><span>{dateText(appointment.preferred_date)} · {appointment.service_type === "clinic" ? (en ? "In person" : "حضوري") : (en ? "Telehealth" : "عن بُعد")}</span></div>
      <span className={"status " + appointment.status}>{statusText(appointment.status)}</span>
      {doctor && <Link href={"/doctors/" + doctor.id} className="text-link">{en ? "View doctor" : "عرض الطبيب"}</Link>}
    </article>;
  };

  return <main className="care-page" dir={en ? "ltr" : "rtl"}>
    <SiteHeader />
    <section className="care-content">
      <div className="kicker">{en ? "Your account" : "مساحة المستخدم"}</div>
      <h1>{profile?.role === "admin" ? (en ? "Personal dashboard" : "لوحة الاستخدام الشخصي") : (en ? "Dashboard" : "لوحة التحكم")}</h1>
      {loading ? <p>{en ? "Loading account…" : "جارٍ تحميل الحساب…"}</p> : error ? <div className="ai-urgent">{error}</div> : profile && <>
        <div className="doctor-profile"><div><div className="kicker">{roleName}</div><h2>{profile.full_name}</h2><p>{profile.phone ?? ""}</p><p className="safety">{en ? "Role" : "الدور"}: {roleName}</p></div></div>
        {(profile.role === "provider" || doctorWorkspace) && <>
          <div className="dashboard-section-heading"><div><div className="kicker">{en ? "Your practice" : "ملفك المهني"}</div><h2>{en ? "Doctor profiles and applications" : "ملفات الطبيب وطلبات التسجيل"}</h2></div><Link href="/join" className="primary">{en ? "Submit or check an application" : "تقديم أو متابعة طلب التسجيل"}</Link></div>
          {applications.length ? <div className="review-list">{applications.map((application) => <article className="review-card" key={application.id}><b>{application.facility_name}</b><span> · {statusText(application.status)}</span><p>{en ? "Submitted" : "تاريخ التقديم"}: {dateText(application.submitted_at)}</p></article>)}</div> : <p>{en ? "No doctor applications yet." : "لا توجد طلبات تسجيل بعد."}</p>}
          {doctors.length === 0 ? <div className="dashboard-empty"><b>{en ? "No doctor profile is linked to this account yet." : "لا يوجد ملف طبيب مرتبط بهذا الحساب بعد."}</b><p>{en ? "Your doctor account must be linked to the approved doctor profile before appointments can be assigned." : "يجب ربط حساب الطبيب بملفه المعتمد حتى يمكن إسناد المواعيد إليه."}</p><Link href="/join" className="text-link">{en ? "Submit or check your application" : "تقديم أو متابعة طلب التسجيل"}</Link></div> : <>
            <div className="clinic-dashboard-stats"><article><span>{en ? "Doctor profiles" : "ملفات الأطباء"}</span><b>{doctors.length}</b></article><article><span>{en ? "Awaiting your response" : "بانتظار ردك"}</span><b>{pendingCount}</b></article><article><span>{en ? "Confirmed upcoming" : "مواعيد قادمة مؤكدة"}</span><b>{confirmedCount}</b></article></div>
            <div className="doctor-practice-grid">{doctors.map((doctor) => <article className="doctor-practice-card" key={doctor.id}><div><div className="kicker">{en ? "Your clinic profile" : "ملف عيادتك"}</div><h3>{doctor.full_name}</h3><p>{doctor.specialty}</p></div><span className={"status " + (doctor.published ? "approved" : "pending")}>{doctor.published ? (en ? "Published" : "منشور") : (en ? "Under review" : "قيد المراجعة")}</span><div className="doctor-practice-location"><b>{en ? "Clinic" : "العيادة"}</b><span>{facilityById.get(doctor.facility_id)?.name ?? (en ? "Not published yet" : "لم تُنشر بعد")}</span><small>{en ? doctor.governorate : doctor.governorate} · {doctor.area}</small></div>{doctor.published && <Link href={"/doctors/" + doctor.id} className="text-link">{en ? "View public profile →" : "عرض الملف العام ←"}</Link>}</article>)}</div>
            <div className="dashboard-section-heading"><div><div className="kicker">{en ? "Your schedule" : "جدولك"}</div><h2>{en ? "All appointments for your practice" : "جميع مواعيد عيادتك"}</h2></div><div className="dashboard-schedule-actions"><span className="dashboard-count">{upcomingAppointments.length}</span><button className="action" disabled={loading} onClick={() => setRefreshIndex((value) => value + 1)}>{en ? "Refresh" : "تحديث"} ↻</button></div></div>
            {upcomingAppointments.length === 0 ? <p className="dashboard-empty">{en ? "No appointments have been assigned to your doctor profile yet." : "لم تُسند مواعيد إلى ملفك الطبي بعد."}</p> : <div className="upcoming-list">{upcomingAppointments.map((appointment) => <article className="upcoming-card" key={appointment.id}>
              <div className="upcoming-card-top"><div><div className="kicker">{dateText(appointment.preferred_date)}</div><h3>{appointment.patient_name}</h3></div><span className={"status " + appointment.status}>{statusText(appointment.status)}</span></div>
              <div className="upcoming-details"><span><b>{en ? "Doctor" : "الطبيب"}</b>{doctorById.get(appointment.doctor_id)?.full_name ?? "—"}</span><span><b>{en ? "Phone" : "الهاتف"}</b><a href={"tel:" + appointment.contact_phone}>{appointment.contact_phone}</a></span><span><b>{en ? "Visit type" : "نوع الزيارة"}</b>{appointment.service_type === "clinic" ? (en ? "In person" : "حضوري") : (en ? "Telehealth" : "عن بُعد")}</span>{appointment.contact_email && <span><b>{en ? "Email" : "البريد الإلكتروني"}</b><a href={"mailto:" + appointment.contact_email}>{appointment.contact_email}</a></span>}</div>
              {appointment.note && <p className="upcoming-note"><b>{en ? "Patient note" : "ملاحظة المريض"}:</b> {appointment.note}</p>}
              {appointment.status === "pending" && <div className="upcoming-actions"><button className="action" disabled={busyAppointment === appointment.id} onClick={() => void updateAppointment(appointment.id, "confirmed")}>{en ? "Accept appointment" : "قبول الموعد"}</button><button className="action danger" disabled={busyAppointment === appointment.id} onClick={() => void updateAppointment(appointment.id, "declined")}>{en ? "Reject" : "رفض"}</button></div>}
              {appointment.status === "confirmed" && <div className="upcoming-actions"><button className="action" disabled={busyAppointment === appointment.id} onClick={() => void updateAppointment(appointment.id, "done")}>{en ? "Mark finished" : "تحديد كمكتمل"}</button></div>}
            </article>)}</div>}
          </>}
        </>}
        {(profile.role === "patient" || profile.role === "admin") && <>
          <div className="dashboard-section-heading"><div><div className="kicker">{en ? "Your care" : "رعايتك"}</div><h2>{en ? "My appointments" : "مواعيدي"}</h2></div></div>
          <section className="patient-appointment-section"><h3>{en ? "Upcoming appointments" : "المواعيد القادمة"}</h3>{upcomingPatientAppointments.length ? <div className="personal-appointment-list">{upcomingPatientAppointments.map(patientAppointmentCard)}</div> : <p className="dashboard-empty">{en ? "No upcoming appointments." : "لا توجد مواعيد قادمة."}</p>}</section>
          <section className="patient-appointment-section"><h3>{en ? "Previous appointments" : "المواعيد السابقة"}</h3>{previousPatientAppointments.length ? <div className="personal-appointment-list">{previousPatientAppointments.map(patientAppointmentCard)}</div> : <p className="dashboard-empty">{en ? "No previous appointments." : "لا توجد مواعيد سابقة."}</p>}</section>
        </>}
      </>}
    </section>
  </main>;
}
