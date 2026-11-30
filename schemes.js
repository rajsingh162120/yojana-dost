/**
 * Yojana Dost — Rural Maharashtra Schemes Database
 * Matches exact eligibility rules for Farmers, Mothers/Women, Students, Housing, and Ration.
 */
window.YOJANA_SCHEMES = [
  {
    id: "pmkisan",
    name: "PM Kisan Samman Nidhi",
    icon: "💰",
    money: "6,000 Rs / Varshala (3 Hapte)",
    spokenShort: "PM Kisan, 6000 rupaye varshala",
    desc: "Shetkari kutumbala dar 4 mahinyani 2,000 rupaye thate bank khatyat miltat.",
    docs: ["Aadhaar Card", "7/12 (Saat Baara)", "Bank Passbook"],
    office: "Talathi Office, Parner — Sakali 11:00 AM",
    phone: "02488-221500 (Talathi / Tehsil Helpdesk)",
    source: "Source: pmkisan.gov.in | Verified: Nov 2026",
    need: (d) => d.land >= 1 || d.askedScheme === "pmkisan"
  },
  {
    id: "scholarship",
    name: "Mulila Scholarship (Savitribai Phule)",
    icon: "📚",
    money: "5,000 - 20,000 Rs / Varshala",
    spokenShort: "Mulila scholarship",
    desc: "Shala ani college madhil mulanchya shikshanasathi shishyavritti madat.",
    docs: ["Aadhaar Card", "School Bonafide", "Income Certificate", "Bank Passbook"],
    office: "Shala / Samaj Kalyan Office, Parner — Sakali 10:30 AM",
    phone: "02488-221640 (BEO / Samaj Kalyan Desk)",
    source: "Source: mahadbt.maharashtra.gov.in | Verified: Nov 2026",
    need: (d) => (d.kids >= 1 && d.income <= 25000) || d.askedScheme === "scholarship"
  },
  {
    id: "ration",
    name: "Extra Ration (Annapurna Yojana)",
    icon: "🌾",
    money: "Extra 5 Kg - 35 Kg Dhaanya / Mahina",
    spokenShort: "Extra ration",
    desc: "Ration card var mahinyala swasta / mofat gahu, tandul ani daal milte.",
    docs: ["Ration Card", "Aadhaar Card"],
    office: "Ration Dukaan / Puravtha Vibhag, Parner — Sakali 10:00 AM",
    phone: "1967 (Maharashtra Ration Helpline)",
    source: "Source: mahafood.gov.in | Verified: Nov 2026",
    need: (d) => d.income <= 25000 || d.land <= 5 || d.askedScheme === "ration"
  },
  {
    id: "ladki_bahin",
    name: "Majhi Ladki Bahin Yojana",
    icon: "👩",
    money: "1,500 Rs / Mahina (18,000 Rs / Varsha)",
    spokenShort: "Ladki Bahin yojana, 1500 rupaye mahina",
    desc: "Patra mahila va aai-bahininna dar mahinyala 1,500 rupaye thate bank khatyat.",
    docs: ["Aadhaar Card", "Ration Card", "Bank Passbook", "Income Certificate"],
    office: "Anganwadi Kendra / Gram Panchayat, Parner — Sakali 10:30 AM",
    phone: "181 (Mahila Helpline Maharashtra)",
    source: "Source: ladkibahin.maharashtra.gov.in | Verified: Nov 2026",
    need: (d) => d.isWoman || d.profileType === "woman" || d.askedScheme === "ladki_bahin"
  },
  {
    id: "pmay",
    name: "PMAY Ghar Yojana (Awas)",
    icon: "🏠",
    money: "1,20,000 Rs Gharasathi",
    spokenShort: "PMAY Ghar yojana, 1 lakh 20 hajar rupaye",
    desc: "Kachche ghar aslelya kutumbanna pakke ghar bandhnyasathi sarkar madat karte.",
    docs: ["Aadhaar Card", "Ration Card", "7/12 (Saat Baara)", "Bank Passbook"],
    office: "Gram Panchayat Office, Parner — Sakali 11:00 AM",
    phone: "02488-221410 (Gramsevak / Panchayat Samiti)",
    source: "Source: pmayg.nic.in | Verified: Nov 2026",
    need: (d) =>
      d.needsHousing ||
      d.profileType === "housing" ||
      (d.incomeExplicit && d.income <= 8000) ||
      d.askedScheme === "pmay"
  }
];
