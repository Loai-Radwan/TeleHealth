import type { DemoData } from "@/lib/types";

// All records below are fictional demo content, not real care providers or bookings.
export const demoData: DemoData = {
  facilities: [
    { id: "F-01", name: "مركز الحياة الطبي", city: "إب", area: "مركز المدينة", kind: "مركز طبي", published: true, latitude: 13.9667, longitude: 44.1833, locationVerified: false },
    { id: "F-02", name: "مستشفى النور التخصصي", city: "صنعاء", area: "حدة", kind: "مستشفى", published: true, latitude: 15.3694, longitude: 44.191, locationVerified: false },
    { id: "F-03", name: "عيادات الندى", city: "تعز", area: "جمال", kind: "عيادات", published: true, latitude: 13.5795, longitude: 44.0209, locationVerified: false },
    { id: "F-04", name: "مركز عدن للرعاية", city: "عدن", area: "المنصورة", kind: "مركز صحي", published: true, latitude: 12.7855, longitude: 45.0187, locationVerified: false },
  ],
  doctors: [
    { id: "D-101", name: "د. أمل ياسين", specialty: "طب الأطفال", city: "إب", area: "مركز المدينة", facilityId: "F-01", bio: "أخصائية طب أطفال بخبرة في متابعة نمو الطفل والرعاية الوقائية.", experience: 12, rating: 4.9, reviews: 124, services: ["clinic", "telehealth"], published: true },
    { id: "D-102", name: "د. سامي الحداد", specialty: "طب القلب", city: "صنعاء", area: "حدة", facilityId: "F-02", bio: "استشاري أمراض القلب والأوعية الدموية.", experience: 16, rating: 4.8, reviews: 98, services: ["clinic"], published: true },
    { id: "D-103", name: "د. ندى علي", specialty: "الجلدية", city: "تعز", area: "جمال", facilityId: "F-03", bio: "طبيبة جلدية تهتم بصحة البشرة والرعاية الجلدية.", experience: 9, rating: 4.9, reviews: 87, services: ["clinic", "telehealth"], published: true },
    { id: "D-104", name: "د. مازن الصلاحي", specialty: "طب الأسنان", city: "إب", area: "الظهار", facilityId: "F-01", bio: "طبيب أسنان يقدم الفحص والعناية بصحة الفم.", experience: 11, rating: 4.7, reviews: 63, services: ["clinic"], published: true },
    { id: "D-105", name: "د. ليلى الشامي", specialty: "طب الأسرة", city: "عدن", area: "المنصورة", facilityId: "F-04", bio: "طبيبة أسرة للرعاية الأولية ومتابعة الحالات الشائعة.", experience: 14, rating: 4.8, reviews: 76, services: ["clinic", "telehealth"], published: true },
    { id: "D-106", name: "د. خالد القيسي", specialty: "العظام", city: "إب", area: "مركز المدينة", facilityId: "F-01", bio: "استشاري جراحة العظام والإصابات.", experience: 18, rating: 4.6, reviews: 54, services: ["clinic", "telehealth"], published: true },
    { id: "D-107", name: "د. مها الحكيمي", specialty: "طب القلب", city: "صنعاء", area: "حدة", facilityId: "F-02", bio: "ملف طبيب توضيحي ضمن بيانات العرض التجريبية.", experience: 8, rating: 0, reviews: 0, services: ["clinic", "telehealth"], published: true },
    { id: "D-108", name: "د. فهد النجار", specialty: "طب الأطفال", city: "تعز", area: "جمال", facilityId: "F-03", bio: "ملف طبيب توضيحي ضمن بيانات العرض التجريبية.", experience: 10, rating: 0, reviews: 0, services: ["clinic"], published: true },
    { id: "D-109", name: "د. سلوى قاسم", specialty: "الجلدية", city: "عدن", area: "المنصورة", facilityId: "F-04", bio: "ملف طبيب توضيحي ضمن بيانات العرض التجريبية.", experience: 7, rating: 0, reviews: 0, services: ["clinic", "telehealth"], published: true },
    { id: "D-110", name: "د. عادل النعماني", specialty: "طب الأسرة", city: "إب", area: "مركز المدينة", facilityId: "F-01", bio: "ملف طبيب توضيحي ضمن بيانات العرض التجريبية.", experience: 13, rating: 0, reviews: 0, services: ["clinic"], published: true },
    { id: "D-111", name: "د. ريم المقطري", specialty: "طب الأسنان", city: "صنعاء", area: "حدة", facilityId: "F-02", bio: "ملف طبيب توضيحي ضمن بيانات العرض التجريبية.", experience: 6, rating: 0, reviews: 0, services: ["clinic", "telehealth"], published: true },
    { id: "D-112", name: "د. ناصر العمري", specialty: "العظام", city: "تعز", area: "جمال", facilityId: "F-03", bio: "ملف طبيب توضيحي ضمن بيانات العرض التجريبية.", experience: 15, rating: 0, reviews: 0, services: ["clinic"], published: true },
    { id: "D-113", name: "د. هناء اليافعي", specialty: "طب الأطفال", city: "عدن", area: "المنصورة", facilityId: "F-04", bio: "ملف طبيب توضيحي ضمن بيانات العرض التجريبية.", experience: 9, rating: 0, reviews: 0, services: ["clinic", "telehealth"], published: true },
    { id: "D-114", name: "د. يحيى الصبري", specialty: "طب القلب", city: "إب", area: "مركز المدينة", facilityId: "F-01", bio: "ملف طبيب توضيحي ضمن بيانات العرض التجريبية.", experience: 17, rating: 0, reviews: 0, services: ["clinic"], published: true },
    { id: "D-115", name: "د. ابتسام الشرفي", specialty: "الجلدية", city: "صنعاء", area: "حدة", facilityId: "F-02", bio: "ملف طبيب توضيحي ضمن بيانات العرض التجريبية.", experience: 11, rating: 0, reviews: 0, services: ["clinic", "telehealth"], published: true },
    { id: "D-116", name: "د. طارق المذحجي", specialty: "طب الأسرة", city: "تعز", area: "جمال", facilityId: "F-03", bio: "ملف طبيب توضيحي ضمن بيانات العرض التجريبية.", experience: 14, rating: 0, reviews: 0, services: ["clinic"], published: true },
    { id: "D-117", name: "د. صفاء باوزير", specialty: "طب الأسنان", city: "عدن", area: "المنصورة", facilityId: "F-04", bio: "ملف طبيب توضيحي ضمن بيانات العرض التجريبية.", experience: 5, rating: 0, reviews: 0, services: ["clinic", "telehealth"], published: true },
    { id: "D-118", name: "د. أمين الوجيه", specialty: "العظام", city: "صنعاء", area: "حدة", facilityId: "F-02", bio: "ملف طبيب توضيحي ضمن بيانات العرض التجريبية.", experience: 12, rating: 0, reviews: 0, services: ["clinic"], published: true },
    { id: "D-119", name: "د. مريم الشامي", specialty: "طب الأطفال", city: "إب", area: "مركز المدينة", facilityId: "F-01", bio: "ملف طبيب توضيحي ضمن بيانات العرض التجريبية.", experience: 8, rating: 0, reviews: 0, services: ["clinic", "telehealth"], published: true },
    { id: "D-120", name: "د. زياد باحارثة", specialty: "طب القلب", city: "عدن", area: "المنصورة", facilityId: "F-04", bio: "ملف طبيب توضيحي ضمن بيانات العرض التجريبية.", experience: 16, rating: 0, reviews: 0, services: ["clinic"], published: true },  ],
  appointments: [
    { id: "TH-26041", doctorId: "D-101", patientName: "أحمد محمد", phone: "777123456", email: "", date: "2026-12-12", service: "clinic", note: "", status: "confirmed" },
    { id: "TH-26042", doctorId: "D-103", patientName: "سارة علي", phone: "733456789", email: "", date: "2026-12-14", service: "telehealth", note: "", status: "pending" },
  ],
  applications: [
    { id: "APP-DEMO-01", doctorName: "د. ياسر محمد", specialty: "طب الأسرة", facilityName: "عيادة الأمل التوضيحية", city: "إب", area: "الظهار", phone: "777000111", licenseReference: "DEMO-LICENSE-01", bio: "طلب تسجيل توضيحي لمراجعة الفريق.", experience: 6, services: ["clinic"], latitude: 13.9667, longitude: 44.1833, status: "pending", submittedAt: "2026-12-06" },
  ],
};

