"use client";

import { createContext, useContext, useSyncExternalStore } from "react";

export type Lang = "en" | "bn";

const STORAGE_KEY = "krishihaat_lang";
const listeners = new Set<() => void>();

function getSnapshot(): Lang {
  if (typeof window === "undefined") return "en";
  return localStorage.getItem(STORAGE_KEY) === "bn" ? "bn" : "en";
}

function getServerSnapshot(): Lang {
  return "en";
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

const DICT = {
  en: {
    navHome: "Home",
    navBatches: "Harvest Batches",
    navAbout: "About",
    navLogin: "Login",
    navRegister: "Register",
    heroBadge: "Zero Middlemen • Verified Bangladeshi Farms",
    heroTitle: "Pre-order This Season's Harvest, Straight From the Farmer",
    heroSub:
      "Reserve traceable Rajshahi mangoes, Dinajpur lychees, aromatic Chinigura rice, and Sundarbans honey before harvest day—at a fair price for both grower and buyer.",
    browseBtn: "Browse Harvests",
    sellBtn: "Sell Your Harvest",
    catHeading: "Shop By Harvest Category",
    catSub: "Direct farm-to-kitchen staples from verified Bangladeshi growers.",
    trustPure: "100% Natural & Preservative-Free",
    trustDirect: "Direct From Origin Districts",
    trustSecure: "SSLCommerz Verified Checkout",
    trustDispatch: "Fresh Chilled Farm Dispatch",
    openHeading: "Open Harvest Batches",
    openSub: "Latest upcoming harvests ready for direct pre-order.",
    viewAll: "View all batches",
    howHeading: "How KrishiHaat Works",
    howSub: "Four transparent steps from the orchard to your kitchen.",
    whyHeading: "Why Buy Direct From Verified Farmers?",
    whySub:
      "Traditional supply chains pass seasonal produce through multiple middlemen, delaying delivery and raising prices. KrishiHaat lets you trace every kilogram back to an admin-verified cooperative.",
    aboutBadge: "About KrishiHaat",
    aboutTitle: "Connecting Bangladeshi Farmers Directly With City Kitchens",
    footerTagline:
      "Farm-to-Home Harvest Pre-Order Platform connecting verified Bangladeshi farmer groups directly with city buyers.",
    loadingText: "Loading fresh harvests...",
    batchesTitle: "Harvest Batches Marketplace",
    batchesSub:
      "Explore direct pre-order batches from verified farmers across Bangladesh. Filter by crop category, district, or sort by pricing and harvest time.",
    allHarvests: "All Harvests",
    searchPlaceholder: "Search title or crop name...",
    allCategories: "All Categories",
    allDistricts: "All Districts",
    sortNewest: "Newest First",
    sortPriceAsc: "Price: Low to High",
    sortPriceDesc: "Price: High to Low",
    sortHarvestAsc: "Harvest Date: Soonest",
    activeFilters: "Active Filters:",
    filterSearch: "Search",
    filterCategory: "Category",
    filterDistrict: "District",
    filterSort: "Sort",
    clearFilters: "Clear Filters",
    noBatchesTitle: "No batches found",
    noBatchesSub: "We couldn't find any harvest batches matching your current filter criteria.",
    clearFiltersViewAll: "Clear Filters & View All",
    previous: "Previous",
    next: "Next",
    backToBatches: "Back to Batches",
    batchNotFound: "Batch Not Found",
    batchNotFoundSub: "The harvest batch you are looking for does not exist or has been removed.",
    soldOut: "Sold Out",
    belowMinOrder: "Below minimum order",
    availableSuffix: "kg available",
    leftSuffix: "kg left",
    preOrderedLabel: "Pre-ordered",
    totalBatchLabel: "Total Batch",
    minOrderLabel: "Min Order",
    harvestDetails: "Harvest Details",
    districtLabel: "District",
    harvestDateLabel: "Harvest Date",
    pricePerKgLabel: "Price per kg",
    deliveryChargeLabel: "Delivery Charge",
    operatorAndFarm: "Operator & Farm",
    farmNameLabel: "Farm Name",
    operatorLabel: "Operator",
    locationLabel: "Location",
    aiTipsTitle: "Storage & Recipe Tips (AI)",
    aiTipsSub: "Get quick freshness & kitchen ideas for",
    getAiTips: "Get AI Tips",
    refreshTips: "Refresh Tips",
    loadingBtn: "Loading...",
    buyerReviewsTitle: "Buyer Reviews",
    noReviewsYet: "No buyer reviews yet. Reviews appear once delivered orders are rated.",
    preorderHarvestTitle: "Pre-order Harvest",
    stockPaused: "Stock refresh paused. Check again before paying.",
    harvestRemoved: "Harvest removed",
    updatesEvery20s: "Updates every 20 seconds",
    preorderSub: "Secure your quantity before harvest day with online payment.",
    loginToPreorderPrompt: "Please log in as a buyer to place a pre-order for this batch.",
    loginToPreorderBtn: "Log In to Pre-order",
    onlyBuyersCanOrder: "Only buyers can place orders.",
    preorderUnavailable: "Pre-order Unavailable",
    harvestDatePassed: "Harvest Date Passed",
    batchClosed: "Batch Closed",
    cannotPlaceOrder: "Cannot Place Order",
    buyerNameLabel: "Buyer Name",
    buyerEmailLabel: "Buyer Email",
    phoneLabel: "Phone Number *",
    phonePlaceholder: "e.g. 01700000000",
    deliveryDistrictLabel: "Delivery District *",
    deliveryAddressLabel: "Delivery Address *",
    deliveryAddressPlaceholder: "House/Street, Area, Thana...",
    quantityKgLabel: "Quantity (kg) *",
    paymentGatewayLabel: "Payment Gateway *",
    sslLabel: "SSLCommerz (bKash, Nagad, Cards)",
    stripeLabel: "Stripe Checkout (Cards — BDT)",
    checkingLabel: "Checking...",
    activeLabel: "Active",
    sandboxOfflineLabel: "Sandbox Offline",
    notConfiguredLabel: "Not Configured",
    sslOfflineNote:
      "SSLCommerz sandbox credentials are currently unavailable on the server; switch to Stripe above to pay immediately.",
    quantityXPrice: "Quantity × Price:",
    totalAmountLabel: "Total Amount:",
    processingLabel: "Processing...",
    proceedPaymentBtn: "Proceed to Secure Payment",
  },
  bn: {
    navHome: "হোম",
    navBatches: "ফসলের ব্যাচ",
    navAbout: "আমাদের সম্পর্কে",
    navLogin: "লগইন",
    navRegister: "রেজিস্টার",
    heroBadge: "মধ্যস্বত্বভোগী ছাড়াই • যাচাইকৃত বাংলাদেশি খামার",
    heroTitle: "এই মৌসুমের তাজা ফসল প্রি-অর্ডার করুন সরাসরি কৃষকের কাছ থেকে",
    heroSub:
      "রাজশাহীর আম, দিনাজপুরের লিচু, সুগন্ধি চিনিগুঁড়া চাল ও সুন্দরবনের মধু ফসল কাটার আগেই ন্যায্য মূল্যে বুকিং দিন।",
    browseBtn: "ফসল দেখুন",
    sellBtn: "ফসল বিক্রি করুন",
    catHeading: "ক্যাটাগরি অনুযায়ী খাঁটি ফসল",
    catSub: "যাচাইকৃত বাংলাদেশি কৃষকের বাগান ও খামার থেকে সরাসরি আপনার ঘরে।",
    trustPure: "শতভাগ খাঁটি ও ভেজালমুক্ত",
    trustDirect: "সরাসরি উৎপত্তি জেলা থেকে সংগ্রহ",
    trustSecure: "নিরাপদ এসএসএল-কমার্স পেমেন্ট",
    trustDispatch: "তাজা অবস্থায় দ্রুত ডেলিভারি",
    openHeading: "চলমান হার্ভেস্ট ব্যাচসমূহ",
    openSub: "সরাসরি প্রি-অর্ডারের জন্য সর্বশেষ উন্মুক্ত ফসলের ব্যাচ।",
    viewAll: "সব ব্যাচ দেখুন",
    howHeading: "কৃষিহাট যেভাবে কাজ করে",
    howSub: "বাগান থেকে আপনার রান্নাঘর পর্যন্ত চারটি সহজ ধাপ।",
    whyHeading: "কেন সরাসরি কৃষকের কাছ থেকে কিনবেন?",
    whySub:
      "প্রচলিত বাজারে একাধিক মধ্যস্বত্বভোগীর কারণে দাম বাড়ে ও মান নষ্ট হয়। কৃষিহাটে প্রতিটি কেজি সরাসরি যাচাইকৃত কৃষক দল থেকে আসে।",
    aboutBadge: "কৃষিহাট সম্পর্কে",
    aboutTitle: "বাংলাদেশের কৃষকদের সাথে শহরের ক্রেতাদের সরাসরি সংযোগ",
    footerTagline:
      "ফার্ম-টু-হোম হার্ভেস্ট প্রি-অর্ডার প্ল্যাটফর্ম — যাচাইকৃত বাংলাদেশি কৃষক সমবায়ের সাথে সরাসরি ক্রেতাদের সেতুবন্ধন।",
    loadingText: "তাজা ফসলের তথ্য লোড হচ্ছে...",
    batchesTitle: "ফসলের ব্যাচ মার্কেটপ্লেস",
    batchesSub:
      "সারা বাংলাদেশের যাচাইকৃত কৃষকদের কাছ থেকে সরাসরি প্রি-অর্ডার ব্যাচ খুঁজুন। ক্যাটাগরি, জেলা, দাম বা ফসল কাটার সময় অনুযায়ী সাজান।",
    allHarvests: "সব ফসল",
    searchPlaceholder: "শিরোনাম বা ফসলের নাম লিখুন...",
    allCategories: "সব ক্যাটাগরি",
    allDistricts: "সব জেলা",
    sortNewest: "নতুন আগে",
    sortPriceAsc: "দাম: কম থেকে বেশি",
    sortPriceDesc: "দাম: বেশি থেকে কম",
    sortHarvestAsc: "ফসল কাটার তারিখ: আগে",
    activeFilters: "চালু ফিল্টার:",
    filterSearch: "খোঁজ",
    filterCategory: "ক্যাটাগরি",
    filterDistrict: "জেলা",
    filterSort: "ক্রম",
    clearFilters: "ফিল্টার মুছুন",
    noBatchesTitle: "কোনো ব্যাচ পাওয়া যায়নি",
    noBatchesSub: "আপনার নির্বাচিত ফিল্টারের সাথে মিলছে এমন কোনো ফসলের ব্যাচ নেই।",
    clearFiltersViewAll: "ফিল্টার মুছে সব দেখুন",
    previous: "আগের পাতা",
    next: "পরের পাতা",
    backToBatches: "সব ব্যাচে ফিরে যান",
    batchNotFound: "ব্যাচটি পাওয়া যায়নি",
    batchNotFoundSub: "আপনি যে ফসলের ব্যাচটি খুঁজছেন তা নেই বা সরিয়ে নেওয়া হয়েছে।",
    soldOut: "স্টক শেষ",
    belowMinOrder: "সর্বনিম্ন অর্ডারের কম",
    availableSuffix: "কেজি উপলব্ধ",
    leftSuffix: "কেজি বাকি",
    preOrderedLabel: "প্রি-অর্ডার হয়েছে",
    totalBatchLabel: "মোট ব্যাচ",
    minOrderLabel: "সর্বনিম্ন অর্ডার",
    harvestDetails: "ফসলের বিবরণ",
    districtLabel: "জেলা",
    harvestDateLabel: "ফসল কাটার তারিখ",
    pricePerKgLabel: "প্রতি কেজি দাম",
    deliveryChargeLabel: "ডেলিভারি চার্জ",
    operatorAndFarm: "অপারেটর ও খামার",
    farmNameLabel: "খামারের নাম",
    operatorLabel: "অপারেটর",
    locationLabel: "অবস্থান",
    aiTipsTitle: "সংরক্ষণ ও রেসিপি টিপস (AI)",
    aiTipsSub: "তাজা রাখার উপায় ও রান্নার আইডিয়া জানুন:",
    getAiTips: "AI টিপস নিন",
    refreshTips: "টিপস রিফ্রেশ করুন",
    loadingBtn: "লোড হচ্ছে...",
    buyerReviewsTitle: "ক্রেতাদের রিভিউ",
    noReviewsYet: "এখনো কোনো রিভিউ নেই। ডেলিভারির পর ক্রেতারা রেটিং দিলে এখানে দেখাবে।",
    preorderHarvestTitle: "ফসল প্রি-অর্ডার করুন",
    stockPaused: "স্টক আপডেট সাময়িকভাবে বন্ধ। পেমেন্টের আগে আবার দেখুন।",
    harvestRemoved: "ব্যাচটি সরানো হয়েছে",
    updatesEvery20s: "প্রতি ২০ সেকেন্ডে আপডেট হয়",
    preorderSub: "অনলাইন পেমেন্টের মাধ্যমে ফসল কাটার আগেই আপনার পরিমাণ নিশ্চিত করুন।",
    loginToPreorderPrompt: "এই ব্যাচটি প্রি-অর্ডার করতে ক্রেতা হিসেবে লগইন করুন।",
    loginToPreorderBtn: "প্রি-অর্ডারের জন্য লগইন করুন",
    onlyBuyersCanOrder: "শুধু ক্রেতারা অর্ডার করতে পারেন।",
    preorderUnavailable: "প্রি-অর্ডার করা যাবে না",
    harvestDatePassed: "ফসল কাটার তারিখ পেরিয়ে গেছে",
    batchClosed: "ব্যাচটি বন্ধ",
    cannotPlaceOrder: "অর্ডার করা সম্ভব নয়",
    buyerNameLabel: "ক্রেতার নাম",
    buyerEmailLabel: "ক্রেতার ইমেইল",
    phoneLabel: "ফোন নম্বর *",
    phonePlaceholder: "যেমন 01700000000",
    deliveryDistrictLabel: "ডেলিভারি জেলা *",
    deliveryAddressLabel: "ডেলিভারি ঠিকানা *",
    deliveryAddressPlaceholder: "বাসা/রোড, এলাকা, থানা...",
    quantityKgLabel: "পরিমাণ (কেজি) *",
    paymentGatewayLabel: "পেমেন্ট মাধ্যম *",
    sslLabel: "SSLCommerz (বিকাশ, নগদ, কার্ড)",
    stripeLabel: "Stripe Checkout (কার্ড — BDT)",
    checkingLabel: "যাচাই হচ্ছে...",
    activeLabel: "সক্রিয়",
    sandboxOfflineLabel: "স্যান্ডবক্স অফলাইন",
    notConfiguredLabel: "সেট করা নেই",
    sslOfflineNote:
      "সার্ভারে SSLCommerz স্যান্ডবক্স চালু নেই; এখনই পেমেন্ট করতে উপরের Stripe বেছে নিন।",
    quantityXPrice: "পরিমাণ × দাম:",
    totalAmountLabel: "মোট টাকা:",
    processingLabel: "প্রসেস হচ্ছে...",
    proceedPaymentBtn: "নিরাপদ পেমেন্টে যান",
  },
} as const;

interface LanguageContextValue {
  lang: Lang;
  toggleLang: () => void;
  t: (typeof DICT)[Lang];
}

const LanguageContext = createContext<LanguageContextValue | undefined>(undefined);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const lang = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  function toggleLang() {
    const next: Lang = lang === "en" ? "bn" : "en";
    localStorage.setItem(STORAGE_KEY, next);
    listeners.forEach((cb) => cb());
  }

  return (
    <LanguageContext.Provider value={{ lang, toggleLang, t: DICT[lang] }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error("useLanguage must be used within LanguageProvider");
  return ctx;
}

// The root loading fallback can render outside the layout during error prerendering.
export function useTranslations() {
  return DICT[useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)];
}
