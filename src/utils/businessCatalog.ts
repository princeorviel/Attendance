export interface BusinessSubtypeOption {
  id: string;
  label: string;
  sub?: string;
}

export interface BusinessCategoryOption {
  /** Unique UI selection key (e.g. 'shopkeeper', 'office', 'hotel_lodge', 'tuition') */
  key: string;
  /** Underlying domain engine id ('shopkeeper' | 'office' | 'company' | 'factory' | 'service' | 'coaching' | 'landlord' | 'contractor') */
  businessTypeId: string;
  label: string;
  fullLabel: string;
  defaultPlaceSuffix: string;
  subtypeQuestion: string;
  subtypePlaceholder: string;
  subtypes: BusinessSubtypeOption[];
}

export interface BusinessCategoryGroup {
  id: string;
  title: string;
  subtitle: string;
  accent: 'indigo' | 'rose' | 'violet' | 'amber';
  items: BusinessCategoryOption[];
}

export const BUSINESS_CATEGORY_GROUPS: BusinessCategoryGroup[] = [
  {
    id: 'commercial',
    title: 'Shop · Office · Company · Factory',
    subtitle: 'Staff, Employees & Auto Payroll',
    accent: 'indigo',
    items: [
      {
        key: 'shopkeeper',
        businessTypeId: 'shopkeeper',
        label: 'Shop',
        fullLabel: 'Shop / Store',
        defaultPlaceSuffix: 'Shop',
        subtypeQuestion: 'किस चीज़ की Shop है?',
        subtypePlaceholder: 'या अपनी Shop का नाम/प्रकार लिखें...',
        subtypes: [
          { id: 'garments', label: 'कपड़े / Garments', sub: 'Cloth & Readymade' },
          { id: 'kirana', label: 'किराना / Ration Store', sub: 'Grocery & General' },
          { id: 'utensils', label: 'बर्तन / Utensils', sub: 'Steel & Crockery' },
          { id: 'medical', label: 'मेडिकल / Pharmacy', sub: 'Chemist & Clinic' },
          { id: 'electronics', label: 'मोबाइल / Electronics', sub: 'Mobile, TV & Repair' },
          { id: 'hardware', label: 'हार्डवेयर / Paint', sub: 'Building & Tools' },
          { id: 'jewellery', label: 'ज्वेलरी / Jewellery', sub: 'Gold & Silver' },
          { id: 'bakery', label: 'मिठाई / Bakery', sub: 'Sweets & Dairy' },
          { id: 'salon', label: 'सैलून / Cosmetics', sub: 'Beauty & Parlour' },
          { id: 'auto_parts', label: 'ऑटो पार्ट्स / Tyre', sub: 'Spare Parts & Service' },
        ],
      },
      {
        key: 'office',
        businessTypeId: 'office',
        label: 'Office',
        fullLabel: 'Office / Agency',
        defaultPlaceSuffix: 'Office',
        subtypeQuestion: 'किस चीज़ का Office है?',
        subtypePlaceholder: 'या अपने Office का प्रकार लिखें...',
        subtypes: [
          { id: 'ca_office', label: 'CA / Tax Office', sub: 'Accounts, GST & Audit' },
          { id: 'telecalling', label: 'Telecalling / BPO', sub: 'Call Center & Support' },
          { id: 'real_estate', label: 'Property / Real Estate', sub: 'Broker & Builders' },
          { id: 'travel_agency', label: 'Travel / Tour Agency', sub: 'Tickets & Holidays' },
          { id: 'legal', label: 'Advocate / Legal', sub: 'Law & Consultancy' },
          { id: 'digital_agency', label: 'IT / Digital Agency', sub: 'Web, Design & Media' },
          { id: 'finance_office', label: 'Insurance / Finance', sub: 'Loan & Advisory' },
          { id: 'transport_office', label: 'Transport / Courier', sub: 'Logistics & Booking' },
        ],
      },
      {
        key: 'company',
        businessTypeId: 'company',
        label: 'Company',
        fullLabel: 'Company / Firm',
        defaultPlaceSuffix: 'Company',
        subtypeQuestion: 'किस तरह की Company है?',
        subtypePlaceholder: 'या अपनी Company का सेक्टर लिखें...',
        subtypes: [
          { id: 'it_software', label: 'IT / Software Co.', sub: 'Tech & SaaS' },
          { id: 'trading_wholesale', label: 'Trading / Wholesale', sub: 'Distributorship' },
          { id: 'sales_dist', label: 'Sales & Distribution', sub: 'Field Sales & FMCG' },
          { id: 'pharma', label: 'Pharma / Medical Co.', sub: 'MR & Healthcare' },
          { id: 'infra_co', label: 'Construction / Infra', sub: 'Projects & Civil' },
          { id: 'ecommerce', label: 'E-Commerce / Logistics', sub: 'Delivery & Warehouse' },
          { id: 'security_manpower', label: 'Security / Manpower', sub: 'Guards & Staffing' },
          { id: 'mfg_pvt', label: 'Manufacturing Pvt Ltd', sub: 'Corporate Plant' },
        ],
      },
      {
        key: 'factory',
        businessTypeId: 'factory',
        label: 'Factory',
        fullLabel: 'Factory / Workshop',
        defaultPlaceSuffix: 'Factory',
        subtypeQuestion: 'किस चीज़ की Factory / Workshop है?',
        subtypePlaceholder: 'या अपनी Factory का काम लिखें...',
        subtypes: [
          { id: 'garment_unit', label: 'Garment / Stitching', sub: 'Textile & Silai Unit' },
          { id: 'rice_flour_mill', label: 'Rice / Flour / Dal Mill', sub: 'Agro Processing' },
          { id: 'steel_fab', label: 'Steel / Fabrication', sub: 'Welding & Iron Work' },
          { id: 'furniture_ply', label: 'Furniture / Plywood', sub: 'Wood & Sawmill' },
          { id: 'plastic_pack', label: 'Plastic / Packaging', sub: 'Box & Molding' },
          { id: 'food_namkeen', label: 'Food / Namkeen Unit', sub: 'Snacks & Dairy' },
          { id: 'auto_workshop', label: 'Auto Workshop / Garage', sub: 'Machinery & Repair' },
          { id: 'printing_press', label: 'Printing / Press Unit', sub: 'Flex & Offset' },
        ],
      },
    ],
  },
  {
    id: 'hospitality',
    title: 'Hotel · Restaurant · Lodge',
    subtitle: 'Rooms, Tables, Kitchen Shifts & Cashbook',
    accent: 'rose',
    items: [
      {
        key: 'hotel_lodge',
        businessTypeId: 'service',
        label: 'Hotel / Lodge',
        fullLabel: 'Hotel & Lodge',
        defaultPlaceSuffix: 'Hotel',
        subtypeQuestion: 'किस तरह का Hotel / Lodge है?',
        subtypePlaceholder: 'या अपने Hotel का प्रकार लिखें...',
        subtypes: [
          { id: 'budget_hotel', label: 'Hotel / Lodge', sub: 'Room Check-in & Tariff' },
          { id: 'resort_guest', label: 'Resort / Guest House', sub: 'Stay & Hospitality' },
          { id: 'homestay', label: 'Homestay / Dharamshala', sub: 'Short Stay Rooms' },
          { id: 'banquet', label: 'Banquet / Marriage Hall', sub: 'Events & Rooms' },
        ],
      },
      {
        key: 'restaurant_cafe',
        businessTypeId: 'service',
        label: 'Restaurant / Cafe',
        fullLabel: 'Restaurant & Cafe',
        defaultPlaceSuffix: 'Restaurant',
        subtypeQuestion: 'किस तरह का Restaurant है?',
        subtypePlaceholder: 'या अपने Restaurant / Dhaba का प्रकार लिखें...',
        subtypes: [
          { id: 'family_restro', label: 'Family Restaurant', sub: 'Dine-in Tables & Bills' },
          { id: 'cafe_fastfood', label: 'Cafe / Fast Food', sub: 'Coffee & Quick Counter' },
          { id: 'dhaba', label: 'Dhaba / Bhojnalaya', sub: 'Highway & Thali' },
          { id: 'sweet_halwai', label: 'Sweet Shop / Halwai', sub: 'Mithai & Snacks' },
          { id: 'catering', label: 'Catering / Cloud Kitchen', sub: 'Events & Delivery' },
        ],
      },
    ],
  },
  {
    id: 'education',
    title: 'Coaching · Tuition',
    subtitle: 'Batches, Roll-Call, One-Time & EMI Fees',
    accent: 'violet',
    items: [
      {
        key: 'coaching',
        businessTypeId: 'coaching',
        label: 'Coaching',
        fullLabel: 'Coaching Institute',
        defaultPlaceSuffix: 'Coaching',
        subtypeQuestion: 'किस Exam / Course की Coaching है?',
        subtypePlaceholder: 'या कोई और Exam लिखें (e.g. CGPSC, TET)',
        subtypes: [
          { id: 'psc_upsc', label: 'PSC / UPSC', sub: 'PSC & Civil Services' },
          { id: 'railway_ssc', label: 'Railway / SSC', sub: 'NTPC, ALP, CGL & GD' },
          { id: 'neet_jee', label: 'NEET / JEE', sub: 'Medical & Engineering' },
          { id: 'banking_police', label: 'Banking / Police / Vyapam', sub: 'State & Bank Exams' },
          { id: 'computer_english', label: 'Computer / English / Skill', sub: 'DCA, Tally & Spoken' },
        ],
      },
      {
        key: 'tuition',
        businessTypeId: 'coaching',
        label: 'Tuition / Classes',
        fullLabel: 'Tuition & Classes',
        defaultPlaceSuffix: 'Tuition',
        subtypeQuestion: 'किस Class / Subject का Tuition है?',
        subtypePlaceholder: 'या अपनी Class / Subject लिखें...',
        subtypes: [
          { id: 'board_school', label: 'Board (9th – 12th)', sub: 'Maths, Science & Commerce' },
          { id: 'home_tuition', label: 'Tuition (1st – 8th)', sub: 'All Subjects Foundation' },
          { id: 'play_school', label: 'Play School / Kids', sub: 'Nursery & Primary' },
          { id: 'hobby_class', label: 'Music / Dance / Art', sub: 'Activity & Skill Batch' },
        ],
      },
    ],
  },
  {
    id: 'property_site',
    title: 'Landlord · Contractor',
    subtitle: 'Rent & Bijli Meter · Site Dihadi & Kharcha',
    accent: 'amber',
    items: [
      {
        key: 'landlord',
        businessTypeId: 'landlord',
        label: 'Landlord / Rent',
        fullLabel: 'Landlord / Property',
        defaultPlaceSuffix: 'Property',
        subtypeQuestion: 'किस तरह की Property किराये पर है?',
        subtypePlaceholder: 'या अपनी Property का प्रकार लिखें...',
        subtypes: [
          { id: 'rooms_house', label: 'Rooms / House', sub: 'Single Rooms & Floors' },
          { id: 'pg_hostel', label: 'PG / Hostel', sub: 'Beds & Student Stay' },
          { id: 'flats', label: 'Flats / Apartments', sub: '1BHK / 2BHK / 3BHK' },
          { id: 'market_shops', label: 'Commercial Market Shops', sub: 'Shop Complex & Rent' },
          { id: 'godown', label: 'Godown / Warehouse', sub: 'Commercial Storage' },
        ],
      },
      {
        key: 'contractor',
        businessTypeId: 'contractor',
        label: 'Contractor / Site',
        fullLabel: 'Contractor / Site',
        defaultPlaceSuffix: 'Site',
        subtypeQuestion: 'किस तरह का ठेका / Site काम है?',
        subtypePlaceholder: 'या अपने ठेकेदारी काम का प्रकार लिखें...',
        subtypes: [
          { id: 'civil_building', label: 'Civil / Building Work', sub: 'Mistri & Construction' },
          { id: 'interior_paint', label: 'Interior / Paint / POP', sub: 'Finishing & Furniture' },
          { id: 'electrical_plumbing', label: 'Electrical / Plumbing', sub: 'Wiring & Sanitary' },
          { id: 'road_highway', label: 'Road / Infra Work', sub: 'Earthwork & Highway' },
          { id: 'labour_supply', label: 'Labour / Mistri Supply', sub: 'Daily Dihadi Crew' },
        ],
      },
    ],
  },
];

export const ALL_BUSINESS_CATEGORY_OPTIONS: BusinessCategoryOption[] =
  BUSINESS_CATEGORY_GROUPS.flatMap((g) => g.items);

export function findCategoryOptionByKeyOrType(
  keyOrTypeId?: string | null
): BusinessCategoryOption {
  const clean = (keyOrTypeId || '').trim().toLowerCase();
  const exact = ALL_BUSINESS_CATEGORY_OPTIONS.find((o) => o.key === clean);
  if (exact) return exact;
  const byType = ALL_BUSINESS_CATEGORY_OPTIONS.find(
    (o) => o.businessTypeId === clean
  );
  return byType || ALL_BUSINESS_CATEGORY_OPTIONS[0];
}
