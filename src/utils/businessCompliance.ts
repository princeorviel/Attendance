import {
  BusinessSalaryRangeId,
  BusinessSetupProfile,
  BusinessStaffRangeId,
} from '../types';

export const BUSINESS_PROFILE_STORAGE_KEY = 'meri_hazri_business_profile_v1';

export interface IndianStateRule {
  code: string;
  name: string;
  hasProfessionalTax: boolean;
  /** Minimum monthly gross salary at which PT starts in this state (₹) */
  ptMinMonthlySalary: number;
  /** Standard monthly PT amount once above threshold (₹) */
  ptStandardMonthly: number;
  ptNote: string;
  districts: string[];
}

export const INDIAN_STATES: IndianStateRule[] = [
  {
    code: 'BR',
    name: 'Bihar',
    hasProfessionalTax: true,
    ptMinMonthlySalary: 25001,
    ptStandardMonthly: 167,
    ptNote: 'Applies above ₹25,000/mo (₹3L/yr slab)',
    districts: [
      'Patna',
      'Gaya',
      'Muzaffarpur',
      'Bhagalpur',
      'Darbhanga',
      'Purnia',
      'Begusarai',
      'Saran (Chhapra)',
      'Nalanda',
      'Samastipur',
      'East Champaran',
      'West Champaran',
      'Rohtas',
      'Katihar',
      'Siwan',
      'Vaishali',
      'Bhojpur',
      'Saharsa',
      'Munger',
      'Madhubani',
    ],
  },
  {
    code: 'UP',
    name: 'Uttar Pradesh',
    hasProfessionalTax: false,
    ptMinMonthlySalary: 0,
    ptStandardMonthly: 0,
    ptNote: 'No Professional Tax in Uttar Pradesh',
    districts: [
      'Lucknow',
      'Kanpur Nagar',
      'Noida (Gautam Buddha Nagar)',
      'Ghaziabad',
      'Varanasi',
      'Prayagraj',
      'Agra',
      'Meerut',
      'Gorakhpur',
      'Bareilly',
      'Aligarh',
      'Moradabad',
      'Jhansi',
      'Mathura',
      'Ayodhya',
      'Saharanpur',
      'Muzaffarnagar',
      'Firozabad',
      'Jaunpur',
      'Azamgarh',
    ],
  },
  {
    code: 'DL',
    name: 'Delhi (NCT)',
    hasProfessionalTax: false,
    ptMinMonthlySalary: 0,
    ptStandardMonthly: 0,
    ptNote: 'No Professional Tax in Delhi',
    districts: [
      'Central Delhi',
      'New Delhi',
      'South Delhi',
      'North Delhi',
      'East Delhi',
      'West Delhi',
      'South West Delhi',
      'North West Delhi',
      'North East Delhi',
      'Shahdara',
      'South East Delhi',
    ],
  },
  {
    code: 'MH',
    name: 'Maharashtra',
    hasProfessionalTax: true,
    ptMinMonthlySalary: 7501,
    ptStandardMonthly: 200,
    ptNote: '₹175/mo (₹7.5k–₹10k), ₹200/mo (>₹10k)',
    districts: [
      'Mumbai',
      'Mumbai Suburban',
      'Pune',
      'Thane',
      'Nagpur',
      'Nashik',
      'Chhatrapati Sambhajinagar',
      'Solapur',
      'Kolhapur',
      'Raigad',
      'Palghar',
      'Ahmednagar',
      'Jalgaon',
      'Satara',
      'Sangli',
      'Amravati',
      'Nanded',
    ],
  },
  {
    code: 'GJ',
    name: 'Gujarat',
    hasProfessionalTax: true,
    ptMinMonthlySalary: 12001,
    ptStandardMonthly: 200,
    ptNote: '₹200/mo above ₹12,000/mo (up to ₹12,000 Nil)',
    districts: [
      'Ahmedabad',
      'Surat',
      'Vadodara',
      'Rajkot',
      'Bhavnagar',
      'Jamnagar',
      'Gandhinagar',
      'Junagadh',
      'Anand',
      'Kutch',
      'Navsari',
      'Valsad',
      'Bharuch',
      'Mehsana',
      'Morbi',
    ],
  },
  {
    code: 'RJ',
    name: 'Rajasthan',
    hasProfessionalTax: false,
    ptMinMonthlySalary: 0,
    ptStandardMonthly: 0,
    ptNote: 'No Professional Tax in Rajasthan',
    districts: [
      'Jaipur',
      'Jodhpur',
      'Udaipur',
      'Kota',
      'Ajmer',
      'Bikaner',
      'Alwar',
      'Bhilwara',
      'Sikar',
      'Bharatpur',
      'Pali',
      'Sri Ganganagar',
      'Chittorgarh',
      'Nagaur',
    ],
  },
  {
    code: 'MP',
    name: 'Madhya Pradesh',
    hasProfessionalTax: true,
    ptMinMonthlySalary: 18751,
    ptStandardMonthly: 208,
    ptNote: 'Applies above ₹18,750/mo (₹2.25L/yr)',
    districts: [
      'Indore',
      'Bhopal',
      'Jabalpur',
      'Gwalior',
      'Ujjain',
      'Sagar',
      'Rewa',
      'Satna',
      'Dewas',
      'Ratlam',
      'Chhindwara',
      'Singrauli',
      'Katni',
      'Morena',
    ],
  },
  {
    code: 'KA',
    name: 'Karnataka',
    hasProfessionalTax: true,
    ptMinMonthlySalary: 25001,
    ptStandardMonthly: 200,
    ptNote: '₹200/mo above ₹25,000/mo (up to ₹25,000 Nil)',
    districts: [
      'Bengaluru Urban',
      'Bengaluru Rural',
      'Mysuru',
      'Dakshina Kannada (Mangaluru)',
      'Dharwad (Hubballi)',
      'Belagavi',
      'Kalaburagi',
      'Ballari',
      'Tumakuru',
      'Shivamogga',
      'Udupi',
      'Davanagere',
    ],
  },
  {
    code: 'WB',
    name: 'West Bengal',
    hasProfessionalTax: true,
    ptMinMonthlySalary: 20001,
    ptStandardMonthly: 140,
    ptNote: '₹100–₹208/mo above ₹20,000/mo (2026 revised slab)',
    districts: [
      'Kolkata',
      'Howrah',
      'North 24 Parganas',
      'South 24 Parganas',
      'Hooghly',
      'Darjeeling',
      'Paschim Bardhaman',
      'Purba Bardhaman',
      'Nadia',
      'Murshidabad',
      'Jalpaiguri',
      'Malda',
      'Paschim Medinipur',
    ],
  },
  {
    code: 'TN',
    name: 'Tamil Nadu',
    hasProfessionalTax: true,
    ptMinMonthlySalary: 3501,
    ptStandardMonthly: 208,
    ptNote: 'Slab-based ₹23–₹208/mo above ₹3,500/mo',
    districts: [
      'Chennai',
      'Coimbatore',
      'Madurai',
      'Tiruchirappalli',
      'Salem',
      'Tiruppur',
      'Erode',
      'Vellore',
      'Kanchipuram',
      'Chengalpattu',
      'Thanjavur',
      'Tirunelveli',
    ],
  },
  {
    code: 'HR',
    name: 'Haryana',
    hasProfessionalTax: false,
    ptMinMonthlySalary: 0,
    ptStandardMonthly: 0,
    ptNote: 'No Professional Tax in Haryana',
    districts: [
      'Gurugram',
      'Faridabad',
      'Panipat',
      'Ambala',
      'Karnal',
      'Hisar',
      'Rohtak',
      'Sonipat',
      'Panchkula',
      'Rewari',
      'Yamunanagar',
      'Kurukshetra',
    ],
  },
  {
    code: 'PB',
    name: 'Punjab',
    hasProfessionalTax: false,
    ptMinMonthlySalary: 0,
    ptStandardMonthly: 0,
    ptNote: 'No standard monthly Professional Tax for regular shop salaries in Punjab',
    districts: [
      'Ludhiana',
      'Amritsar',
      'Jalandhar',
      'Patiala',
      'SAS Nagar (Mohali)',
      'Bathinda',
      'Hoshiarpur',
      'Pathankot',
      'Moga',
      'Sangrur',
    ],
  },
  {
    code: 'JH',
    name: 'Jharkhand',
    hasProfessionalTax: true,
    ptMinMonthlySalary: 25001,
    ptStandardMonthly: 100,
    ptNote: 'Applies above ₹25,000/mo (₹3L/yr slab)',
    districts: [
      'Ranchi',
      'East Singhbhum (Jamshedpur)',
      'Dhanbad',
      'Bokaro',
      'Hazaribagh',
      'Deoghar',
      'Giridih',
      'Ramgarh',
      'Palamu',
      'Dumka',
    ],
  },
  {
    code: 'TS',
    name: 'Telangana',
    hasProfessionalTax: true,
    ptMinMonthlySalary: 15001,
    ptStandardMonthly: 200,
    ptNote: '₹150/mo (₹15k–₹20k), ₹200/mo (>₹20k)',
    districts: [
      'Hyderabad',
      'Rangareddy',
      'Medchal-Malkajgiri',
      'Warangal',
      'Karimnagar',
      'Nizamabad',
      'Khammam',
      'Nalgonda',
      'Sangareddy',
    ],
  },
  {
    code: 'AP',
    name: 'Andhra Pradesh',
    hasProfessionalTax: true,
    ptMinMonthlySalary: 15001,
    ptStandardMonthly: 200,
    ptNote: '₹150/mo (₹15k–₹20k), ₹200/mo (>₹20k)',
    districts: [
      'Visakhapatnam',
      'NTR (Vijayawada)',
      'Guntur',
      'Tirupati',
      'Kurnool',
      'Kakinada',
      'Nellore',
      'Anantapur',
      'East Godavari',
    ],
  },
  {
    code: 'KL',
    name: 'Kerala',
    hasProfessionalTax: true,
    ptMinMonthlySalary: 2000,
    ptStandardMonthly: 208,
    ptNote: 'Half-yearly slab (up to ₹208/mo equivalent)',
    districts: [
      'Ernakulam (Kochi)',
      'Thiruvananthapuram',
      'Kozhikode',
      'Thrissur',
      'Malappuram',
      'Kannur',
      'Kollam',
      'Palakkad',
      'Kottayam',
      'Alappuzha',
    ],
  },
  {
    code: 'OR',
    name: 'Odisha',
    hasProfessionalTax: false,
    ptMinMonthlySalary: 0,
    ptStandardMonthly: 0,
    ptNote: 'Professional Tax abolished in Odisha (effective April 2026)',
    districts: [
      'Khordha (Bhubaneswar)',
      'Cuttack',
      'Sundargarh (Rourkela)',
      'Ganjam (Berhampur)',
      'Puri',
      'Sambalpur',
      'Balasore',
      'Mayurbhanj',
    ],
  },
  {
    code: 'AS',
    name: 'Assam',
    hasProfessionalTax: true,
    ptMinMonthlySalary: 15001,
    ptStandardMonthly: 180,
    ptNote: '₹180/mo (₹15k–₹25k), ₹208/mo (>₹25k)',
    districts: [
      'Kamrup Metropolitan (Guwahati)',
      'Dibrugarh',
      'Jorhat',
      'Cachar (Silchar)',
      'Nagaon',
      'Tinsukia',
      'Sonitpur',
      'Barpeta',
    ],
  },
  {
    code: 'CG',
    name: 'Chhattisgarh',
    hasProfessionalTax: false,
    ptMinMonthlySalary: 0,
    ptStandardMonthly: 0,
    ptNote: 'Salaried staff are exempt from Professional Tax in Chhattisgarh',
    districts: [
      'Raipur',
      'Durg (Bhilai)',
      'Bilaspur',
      'Korba',
      'Raigarh',
      'Rajnandgaon',
      'Bastar (Jagdalpur)',
      'Surguja (Ambikapur)',
      'Dhamtari',
      'Janjgir-Champa',
      'Mahasamund',
      'Kanker',
      'Kabirdham (Kawardha)',
      'Balod',
      'Baloda Bazar',
      'Bemetara',
      'Jashpur',
      'Mungeli',
      'Surajpur',
      'Koriya',
    ],
  },
  {
    code: 'UK',
    name: 'Uttarakhand',
    hasProfessionalTax: false,
    ptMinMonthlySalary: 0,
    ptStandardMonthly: 0,
    ptNote: 'No Professional Tax in Uttarakhand',
    districts: [
      'Dehradun',
      'Haridwar',
      'Nainital (Haldwani)',
      'Udham Singh Nagar',
      'Tehri Garhwal',
      'Almora',
      'Pauri Garhwal',
    ],
  },
  {
    code: 'HP',
    name: 'Himachal Pradesh',
    hasProfessionalTax: false,
    ptMinMonthlySalary: 0,
    ptStandardMonthly: 0,
    ptNote: 'No Professional Tax in Himachal Pradesh',
    districts: [
      'Shimla',
      'Kangra (Dharamshala)',
      'Solan',
      'Mandi',
      'Kullu',
      'Una',
      'Hamirpur',
      'Sirmaur',
    ],
  },
  {
    code: 'JK',
    name: 'Jammu & Kashmir',
    hasProfessionalTax: false,
    ptMinMonthlySalary: 0,
    ptStandardMonthly: 0,
    ptNote: 'No Professional Tax in J&K',
    districts: ['Jammu', 'Srinagar', 'Anantnag', 'Baramulla', 'Udhampur', 'Kathua'],
  },
  {
    code: 'GA',
    name: 'Goa',
    hasProfessionalTax: false,
    ptMinMonthlySalary: 0,
    ptStandardMonthly: 0,
    ptNote: 'No Professional Tax in Goa',
    districts: ['North Goa (Panaji)', 'South Goa (Margao)'],
  },
  {
    code: 'CH',
    name: 'Chandigarh',
    hasProfessionalTax: false,
    ptMinMonthlySalary: 0,
    ptStandardMonthly: 0,
    ptNote: 'No Professional Tax in Chandigarh',
    districts: ['Chandigarh'],
  },
  {
    code: 'TR',
    name: 'Tripura',
    hasProfessionalTax: true,
    ptMinMonthlySalary: 7501,
    ptStandardMonthly: 208,
    ptNote: 'Slab-based above ₹7,500/mo',
    districts: ['West Tripura (Agartala)', 'South Tripura', 'North Tripura', 'Gomati'],
  },
  {
    code: 'ML',
    name: 'Meghalaya',
    hasProfessionalTax: true,
    ptMinMonthlySalary: 4167,
    ptStandardMonthly: 208,
    ptNote: 'Slab-based above ₹50k/yr',
    districts: ['East Khasi Hills (Shillong)', 'West Garo Hills (Tura)', 'Ri Bhoi'],
  },
  {
    code: 'MN',
    name: 'Manipur',
    hasProfessionalTax: true,
    ptMinMonthlySalary: 4167,
    ptStandardMonthly: 208,
    ptNote: 'Slab-based above ₹50k/yr',
    districts: ['Imphal West', 'Imphal East', 'Thoubal', 'Churachandpur'],
  },
  {
    code: 'MZ',
    name: 'Mizoram',
    hasProfessionalTax: true,
    ptMinMonthlySalary: 5001,
    ptStandardMonthly: 208,
    ptNote: 'Slab-based above ₹5,000/mo',
    districts: ['Aizawl', 'Lunglei', 'Champhai'],
  },
  {
    code: 'NL',
    name: 'Nagaland',
    hasProfessionalTax: true,
    ptMinMonthlySalary: 4001,
    ptStandardMonthly: 208,
    ptNote: 'Slab-based above ₹4,000/mo',
    districts: ['Dimapur', 'Kohima', 'Mokokchung'],
  },
  {
    code: 'SK',
    name: 'Sikkim',
    hasProfessionalTax: true,
    ptMinMonthlySalary: 20001,
    ptStandardMonthly: 200,
    ptNote: 'Applies above ₹20,000/mo',
    districts: ['Gangtok', 'Namchi', 'Gyalshing'],
  },
  {
    code: 'AR',
    name: 'Arunachal Pradesh',
    hasProfessionalTax: false,
    ptMinMonthlySalary: 0,
    ptStandardMonthly: 0,
    ptNote: 'No Professional Tax in Arunachal Pradesh',
    districts: ['Papum Pare (Itanagar)', 'Tawang', 'East Siang'],
  },
  {
    code: 'PY',
    name: 'Puducherry',
    hasProfessionalTax: true,
    ptMinMonthlySalary: 16667,
    ptStandardMonthly: 150,
    ptNote: 'Half-yearly slab above ₹1L/6-months',
    districts: ['Puducherry', 'Karaikal', 'Yanam', 'Mahe'],
  },
  {
    code: 'DN',
    name: 'Dadra & Nagar Haveli and Daman & Diu',
    hasProfessionalTax: false,
    ptMinMonthlySalary: 0,
    ptStandardMonthly: 0,
    ptNote: 'No Professional Tax in DNH & DD',
    districts: ['Dadra & Nagar Haveli (Silvassa)', 'Daman', 'Diu'],
  },
  {
    code: 'AN',
    name: 'Andaman & Nicobar',
    hasProfessionalTax: false,
    ptMinMonthlySalary: 0,
    ptStandardMonthly: 0,
    ptNote: 'No Professional Tax in A&N Islands',
    districts: ['South Andaman (Port Blair)', 'North & Middle Andaman', 'Nicobar'],
  },
  {
    code: 'LA',
    name: 'Ladakh',
    hasProfessionalTax: false,
    ptMinMonthlySalary: 0,
    ptStandardMonthly: 0,
    ptNote: 'No Professional Tax in Ladakh',
    districts: ['Leh', 'Kargil'],
  },
  {
    code: 'LD',
    name: 'Lakshadweep',
    hasProfessionalTax: false,
    ptMinMonthlySalary: 0,
    ptStandardMonthly: 0,
    ptNote: 'No Professional Tax in Lakshadweep',
    districts: ['Kavaratti', 'Agatti', 'Minicoy'],
  },
];

export const POPULAR_STATE_CODES = [
  'BR',
  'UP',
  'DL',
  'MH',
  'GJ',
  'RJ',
  'MP',
  'CG',
  'KA',
  'WB',
  'TN',
  'HR',
  'JH',
  'PB',
  'OR',
  'TS',
  'AP',
  'KL',
  'AS',
  'UK',
  'HP',
];

const STATE_SEARCH_ALIASES: Record<string, string[]> = {
  CG: ['chattigarh', 'chattisgarh', 'chhatisgarh', 'chhattishgarh', 'cg'],
  OR: ['orissa', 'odisa', 'odisha'],
  UK: ['uttaranchal', 'uttrakhand', 'uttarakhand'],
  PY: ['pondicherry', 'pondi', 'puducherry'],
  MH: ['maharastra', 'mumbai', 'bombay', 'pune'],
  GJ: ['gujrat', 'gujarat', 'ahmedabad', 'surat'],
  RJ: ['rajastan', 'rajashthan', 'rajasthan', 'jaipur'],
  KA: ['karnatak', 'karnataka', 'bangalore', 'bengaluru'],
  TS: ['telengana', 'telangana', 'hyderabad'],
  JH: ['jharkand', 'jharkhand', 'ranchi'],
  WB: ['bengal', 'west bengal', 'kolkata', 'calcutta'],
  TN: ['tamilnadu', 'tamil nadu', 'chennai', 'madras'],
  JK: ['jammu', 'kashmir', 'j&k', 'jk'],
  DL: ['new delhi', 'ncr', 'delhi'],
  UP: ['uttarpradesh', 'up', 'lucknow', 'noida'],
  MP: ['madhyapradesh', 'mp', 'indore', 'bhopal'],
  AP: ['andhra', 'andhrapradesh', 'ap'],
  HP: ['himachal', 'shimla'],
  DN: ['daman', 'diu', 'dadra', 'silvassa'],
  AN: ['andaman', 'nicobar', 'port blair'],
};

const ALL_STATES_SORTED: IndianStateRule[] = [...INDIAN_STATES].sort((a, b) =>
  a.name.localeCompare(b.name)
);

function isSubsequence(needle: string, haystack: string): boolean {
  let i = 0;
  for (let j = 0; j < haystack.length && i < needle.length; j++) {
    if (needle[i] === haystack[j]) i++;
  }
  return i === needle.length;
}

/**
 * Returns all 36 Indian States & UTs alphabetically when query is empty,
 * and supports direct name/code/district/alias & typo-tolerant matching when searching.
 */
export function searchIndianStates(query: string): IndianStateRule[] {
  const q = query.trim().toLowerCase();
  if (!q) return ALL_STATES_SORTED;

  const compactQ = q.replace(/[^a-z0-9]/g, '');

  return ALL_STATES_SORTED.filter((st) => {
    const nameLower = st.name.toLowerCase();
    const codeLower = st.code.toLowerCase();
    if (nameLower.includes(q) || codeLower === q) return true;

    const aliases = STATE_SEARCH_ALIASES[st.code] || [];
    if (aliases.some((al) => al.includes(q) || q.includes(al))) return true;

    if (st.districts.some((d) => d.toLowerCase().includes(q))) return true;

    if (compactQ.length >= 3) {
      const compactName = nameLower.replace(/[^a-z0-9]/g, '');
      if (isSubsequence(compactQ, compactName)) return true;
      if (
        aliases.some((al) =>
          isSubsequence(compactQ, al.replace(/[^a-z0-9]/g, ''))
        )
      ) {
        return true;
      }
    }
    return false;
  });
}

export interface StaffRangeOption {
  id: BusinessStaffRangeId;
  label: string;
  sub: string;
  representativeMax: number;
}

export const STAFF_RANGE_OPTIONS: StaffRangeOption[] = [
  {
    id: '1_9',
    label: '1 – 9 Staff',
    sub: 'Small Shop / Team',
    representativeMax: 9,
  },
  {
    id: '10_19',
    label: '10 – 19 Staff',
    sub: 'ESIC Threshold (10+)',
    representativeMax: 15,
  },
  {
    id: '20_49',
    label: '20 – 49 Staff',
    sub: 'PF & ESIC Active (20+)',
    representativeMax: 30,
  },
  {
    id: '50_plus',
    label: '50+ Staff',
    sub: 'Full Company Payroll',
    representativeMax: 60,
  },
];

export interface SalaryRangeOption {
  id: BusinessSalaryRangeId;
  label: string;
  sub: string;
  representativeMax: number;
}

export const SALARY_RANGE_OPTIONS: SalaryRangeOption[] = [
  {
    id: 'up_to_10k',
    label: 'Up to ₹10,000',
    sub: 'Basic Staff Pay',
    representativeMax: 10000,
  },
  {
    id: '10k_15k',
    label: '₹10,001 – ₹15,000',
    sub: 'Standard Staff',
    representativeMax: 15000,
  },
  {
    id: '15k_21k',
    label: '₹15,001 – ₹21,000',
    sub: 'ESIC Limit ₹21k',
    representativeMax: 20000,
  },
  {
    id: '21k_25k',
    label: '₹21,001 – ₹25,000',
    sub: 'Above ESIC · PF Ceiling',
    representativeMax: 25000,
  },
  {
    id: '25k_100k',
    label: '₹25,001 – ₹1,00,000',
    sub: 'No Income Tax (TDS)',
    representativeMax: 45000,
  },
  {
    id: 'above_106k',
    label: 'Above ₹1,06,250',
    sub: '₹12.75L+/yr · TDS Applies',
    representativeMax: 120000,
  },
];

export function getStateRule(stateCode: string): IndianStateRule {
  return (
    INDIAN_STATES.find((s) => s.code === stateCode) ||
    INDIAN_STATES.find((s) => s.code === 'BR') ||
    INDIAN_STATES[0]
  );
}

export function inferStaffRangeId(count: number): BusinessStaffRangeId {
  if (count >= 50) return '50_plus';
  if (count >= 20) return '20_49';
  if (count >= 10) return '10_19';
  return '1_9';
}

export function inferSalaryRangeId(salary: number): BusinessSalaryRangeId {
  if (salary > 106250) return 'above_106k';
  if (salary > 25000) return '25k_100k';
  if (salary > 21000) return '21k_25k';
  if (salary > 15000) return '15k_21k';
  if (salary > 10000) return '10k_15k';
  return 'up_to_10k';
}

export interface ComplianceRuleItem {
  key: 'esic' | 'pf' | 'pt' | 'tds' | 'tada';
  title: string;
  shortLabel: string;
  applies: boolean;
  optional?: boolean;
  statusLabel: string;
  reason: string;
  rateSummary: string;
}

export type BusinessSystemTier = 'simple' | 'statutory_lite' | 'full_payroll';

export interface BusinessComplianceEvaluation {
  tier: BusinessSystemTier;
  tierTitle: string;
  tierSummary: string;
  esicApplies: boolean;
  pfApplies: boolean;
  ptApplies: boolean;
  tdsApplies: boolean;
  taApplies: boolean;
  daApplies: boolean;
  defaultTaAmount: number;
  defaultDaPercent: number;
  taDaRecommended: boolean;
  items: ComplianceRuleItem[];
  stateRule: IndianStateRule;
}

/**
 * Evaluates Indian statutory payroll & allowance applicability from Business Setup answers.
 * Rules used (FY 2025-26 / 2026-27):
 * - ESIC: >= 10 staff AND monthly gross salary <= ₹21,000 (0.75% Emp + 3.25% Er)
 * - EPF / PF: >= 20 staff (12% Emp + 12% Er)
 * - Professional Tax (PT): State-specific threshold & slab (all 36 States/UTs)
 * - Income Tax (TDS): New Tax Regime zero tax up to ₹12,75,000/yr (~₹1,06,250/mo)
 * - TA / DA: Automatically enabled wherever standard for the business type & sub-type
 */
export function evaluateBusinessCompliance(input: {
  businessTypeId: string;
  businessSubType?: string;
  maxStaffCount: number;
  maxStaffSalary: number;
  stateCode: string;
}): BusinessComplianceEvaluation {
  const stateRule = getStateRule(input.stateCode);
  const staff = Math.max(1, Math.round(input.maxStaffCount || 1));
  const salary = Math.max(0, Math.round(input.maxStaffSalary || 0));
  const sub = (input.businessSubType || '').toLowerCase();

  // Non-payroll business domains: Landlord (Tenants & Rent) and Coaching/Tuition (Students & Fees)
  if (input.businessTypeId === 'landlord') {
    const highRentTds = salary > 50000;
    const isCommercial = /shop|market|godown|warehouse|commercial/i.test(sub);
    const items: ComplianceRuleItem[] = [];
    if (highRentTds) {
      items.push({
        key: 'tds',
        title: 'Rent TDS (Section 194-IB)',
        shortLabel: 'Rent TDS > ₹50k/mo',
        applies: true,
        statusLabel: 'Auto-Set',
        reason: '2% TDS u/s 194-IB applies on monthly rent above ₹50,000',
        rateSummary: 'Rent Receipt + PAN ready',
      });
    }
    if (isCommercial) {
      items.push({
        key: 'pt',
        title: 'Commercial Rent GST Info',
        shortLabel: 'Commercial Rent GST',
        applies: true,
        statusLabel: 'Auto-Set',
        reason: '18% GST applies on commercial shop/godown rent if annual rent > ₹20L',
        rateSummary: 'Commercial Receipt Format',
      });
    }
    return {
      tier: 'simple',
      tierTitle: 'Property & Rent System',
      tierSummary:
        items.length > 0
          ? 'Monthly Rent, Bijli Meter Billing, Security Deposit & auto-configured Rent Tax notes.'
          : 'Monthly Rent, Bijli/Water Bills, Tenant Ledger & Instant Rent Receipts.',
      esicApplies: false,
      pfApplies: false,
      ptApplies: false,
      tdsApplies: false,
      taApplies: false,
      daApplies: false,
      defaultTaAmount: 0,
      defaultDaPercent: 0,
      taDaRecommended: false,
      items,
      stateRule,
    };
  }

  if (input.businessTypeId === 'coaching') {
    const isTuition = /board|school|tuition|kids|play/i.test(sub);
    return {
      tier: 'simple',
      tierTitle: isTuition ? 'Tuition & Class System' : 'Coaching Institute System',
      tierSummary:
        'Multi-Batch Roll-Call, One-Time & EMI Fee Collection, Fee Receipts & Institute Ledger.',
      esicApplies: false,
      pfApplies: false,
      ptApplies: false,
      tdsApplies: false,
      taApplies: false,
      daApplies: false,
      defaultTaAmount: 0,
      defaultDaPercent: 0,
      taDaRecommended: false,
      items: [
        {
          key: 'pt',
          title: isTuition ? 'Education Fee Tax' : 'Coaching GST Threshold',
          shortLabel: isTuition ? 'GST Exempt' : 'GST Info (>₹20L/yr)',
          applies: true,
          statusLabel: 'Auto-Set',
          reason: isTuition
            ? 'School/Board tuition fees are GST-exempt'
            : 'No GST up to ₹20L annual coaching turnover; 18% above ₹20L',
          rateSummary: 'Clean Fee Receipt Ready',
        },
      ],
      stateRule,
    };
  }

  const esicApplies = staff >= 10 && salary > 0 && salary <= 21000;
  const pfApplies = staff >= 20;
  const ptApplies =
    stateRule.hasProfessionalTax &&
    salary >= stateRule.ptMinMonthlySalary &&
    stateRule.ptMinMonthlySalary > 0;
  const tdsApplies = salary > 106250; // > ₹12.75L/year New Tax Regime

  // Flag TA (Travel Allowance) & DA (Dearness Allowance) where relevant, without forcing arbitrary rupee/% amounts
  let taApplies = false;
  const defaultTaAmount = 0;
  let daApplies = false;
  const defaultDaPercent = 0;

  if (input.businessTypeId === 'company') {
    taApplies = true;
    daApplies = true;
  } else if (input.businessTypeId === 'transport') {
    taApplies = true;
    daApplies = staff >= 10;
  } else if (input.businessTypeId === 'office') {
    taApplies = true;
    daApplies = staff >= 10 || /ca|tax|finance|legal|it/i.test(sub);
  } else if (input.businessTypeId === 'factory') {
    taApplies = staff >= 10;
    daApplies = true;
  } else if (input.businessTypeId === 'contractor') {
    taApplies = true;
    daApplies = staff >= 20;
  } else if (input.businessTypeId === 'service') {
    taApplies = staff >= 10 || /catering|banquet|resort/i.test(sub);
    daApplies = staff >= 20;
  } else {
    // Shopkeeper: keep small shops (<10 staff) clean; enable TA/DA option for larger showrooms/wholesale/field
    taApplies = staff >= 10 || /wholesale|jewellery|auto|hardware|electronics/i.test(sub);
    daApplies = staff >= 20;
  }

  const taDaRecommended = taApplies || daApplies;
  const taDaParts = [
    taApplies ? 'TA (Enter ₹)' : '',
    daApplies ? 'DA (Enter %)' : '',
  ].filter(Boolean);

  const items: ComplianceRuleItem[] = [
    {
      key: 'esic',
      title: 'ESIC (Medical Insurance)',
      shortLabel: 'ESIC',
      applies: esicApplies,
      statusLabel: esicApplies ? 'Auto-Set' : 'Not Required',
      reason: esicApplies
        ? `${staff} staff (≥10) & salary ₹${salary.toLocaleString('en-IN')} ≤ ₹21,000`
        : staff < 10
          ? `Less than 10 staff (${staff} selected)`
          : `Salary ₹${salary.toLocaleString('en-IN')} is above ₹21,000 ESIC limit`,
      rateSummary: 'Employee 0.75% · Employer 3.25%',
    },
    {
      key: 'pf',
      title: 'EPF / PF (Provident Fund)',
      shortLabel: 'EPF / PF',
      applies: pfApplies,
      statusLabel: pfApplies ? 'Auto-Set' : 'Not Required',
      reason: pfApplies
        ? `${staff} staff (≥20 statutory limit)`
        : `Less than 20 staff (${staff} selected)`,
      rateSummary: 'Employee 12% · Employer 12%',
    },
    {
      key: 'pt',
      title: `Professional Tax (${stateRule.name})`,
      shortLabel: 'Prof. Tax',
      applies: ptApplies,
      statusLabel: ptApplies ? 'Auto-Set' : 'Not Required',
      reason: !stateRule.hasProfessionalTax
        ? stateRule.ptNote
        : ptApplies
          ? `${stateRule.ptNote}`
          : `${stateRule.name} PT starts at ₹${stateRule.ptMinMonthlySalary.toLocaleString('en-IN')}/mo`,
      rateSummary: ptApplies
        ? `~₹${computeMonthlyPt(salary, stateRule)}/month`
        : '₹0/month',
    },
    {
      key: 'tds',
      title: 'Income Tax (TDS)',
      shortLabel: 'TDS',
      applies: tdsApplies,
      statusLabel: tdsApplies ? 'Auto-Set' : 'Not Required',
      reason: tdsApplies
        ? 'Above ₹12.75L/yr (₹1,06,250/mo) New Tax Regime'
        : 'Zero tax up to ₹12.75L/yr (₹1,06,250/mo)',
      rateSummary: tdsApplies ? 'New Regime Slab Auto-Calc' : '₹0/month',
    },
    {
      key: 'tada',
      title: 'TA / DA Allowances',
      shortLabel: 'TA / DA',
      applies: taDaRecommended,
      optional: false,
      statusLabel: taDaRecommended ? 'Auto-Set' : 'Not Required',
      reason: taDaRecommended
        ? `Auto-applied for ${input.businessSubType || input.businessTypeId}`
        : 'Not required for small local counter staff',
      rateSummary: taDaParts.length > 0 ? taDaParts.join(' + ') : '₹0/month',
    },
  ];

  const activeStatutoryCount = [
    esicApplies,
    pfApplies,
    ptApplies,
    tdsApplies,
    taDaRecommended,
  ].filter(Boolean).length;

  let tier: BusinessSystemTier = 'simple';
  let tierTitle = 'Simple Business Payroll';
  let tierSummary =
    'Clean Attendance + Salary + Advance ledger with zero unnecessary tax clutter.';

  if (pfApplies || tdsApplies || activeStatutoryCount >= 2) {
    tier = 'full_payroll';
    tierTitle = 'Full Statutory Payroll System';
    tierSummary =
      'Auto-calculates active statutory deductions (PF / ESIC / PT / TDS) & TA / DA allowances.';
  } else if (esicApplies || ptApplies || taDaRecommended) {
    tier = 'statutory_lite';
    tierTitle = 'Smart Compliance Payroll';
    tierSummary = `Auto-configured with ${[
      esicApplies ? 'ESIC' : '',
      ptApplies ? `${stateRule.code} PT` : '',
      taDaRecommended ? 'TA/DA' : '',
    ]
      .filter(Boolean)
      .join(' + ')} directly in monthly salary.`;
  }

  return {
    tier,
    tierTitle,
    tierSummary,
    esicApplies,
    pfApplies,
    ptApplies,
    tdsApplies,
    taApplies,
    daApplies,
    defaultTaAmount,
    defaultDaPercent,
    taDaRecommended,
    items,
    stateRule,
  };
}

export function computeMonthlyPt(
  monthlySalary: number,
  stateRule: IndianStateRule
): number {
  if (!stateRule.hasProfessionalTax || monthlySalary < stateRule.ptMinMonthlySalary) {
    return 0;
  }
  // Accurate quick slabs for top states
  if (stateRule.code === 'MH') {
    return monthlySalary > 10000 ? 200 : 175;
  }
  if (stateRule.code === 'TS' || stateRule.code === 'AP') {
    return monthlySalary > 20000 ? 200 : 150;
  }
  if (stateRule.code === 'WB') {
    if (monthlySalary > 100000) return 208;
    if (monthlySalary > 50000) return 170;
    if (monthlySalary > 30000) return 140;
    return 100;
  }
  if (stateRule.code === 'AS') {
    return monthlySalary > 25000 ? 208 : 180;
  }
  if (stateRule.code === 'MP') {
    if (monthlySalary > 33333) return 208;
    if (monthlySalary > 25000) return 167;
    return 125;
  }
  return stateRule.ptStandardMonthly;
}

/**
 * Estimates monthly Income Tax TDS under New Tax Regime (FY 2025-26 / 2026-27)
 * Standard Deduction: ₹75,000; Section 87A zero-tax threshold: ₹12,00,000 taxable (₹12,75,000 gross).
 */
export function computeMonthlyTds(monthlyGross: number): number {
  const annualGross = monthlyGross * 12;
  if (annualGross <= 1275000) return 0;
  const taxable = Math.max(0, annualGross - 75000);

  let annualTax = 0;
  const slabs: Array<[number, number, number]> = [
    [400000, 800000, 0.05],
    [800000, 1200000, 0.1],
    [1200000, 1600000, 0.15],
    [1600000, 2000000, 0.2],
    [2000000, 2400000, 0.25],
    [2400000, Infinity, 0.3],
  ];
  for (const [low, high, rate] of slabs) {
    if (taxable > low) {
      annualTax += (Math.min(taxable, high) - low) * rate;
    }
  }
  // Marginal relief just above ₹12L taxable
  if (taxable > 1200000 && annualTax > taxable - 1200000) {
    annualTax = taxable - 1200000;
  }
  // Add 4% Health & Education Cess
  const withCess = annualTax * 1.04;
  return Math.round(withCess / 12);
}

export interface StaffStatutoryPayrollBreakdown {
  hasAnyAdjustment: boolean;
  taAmount: number;
  fixedTaAmount: number;
  dailyTaAmount: number;
  dailyTaDays: number;
  commissionAmount: number;
  commissionDays: number;
  totalSalesAmount: number;
  salesTarget: number;
  targetProgressPct: number;
  targetAchieved: boolean;
  targetBonusAmount: number;
  festivalBonusAmount: number;
  festivalBonusLabel: string;
  totalBonusAmount: number;
  daAmount: number;
  totalAllowances: number;
  esicEmployee: number;
  esicEmployer: number;
  pfEmployee: number;
  pfEmployer: number;
  professionalTax: number;
  tdsAmount: number;
  totalStatutoryDeductions: number;
  netAdjustment: number; // +allowances - statutoryDeductions
  appliedDaPercent?: number;
}

export interface StaffAllowanceOverride {
  taEnabled?: boolean;
  taAmount?: number;
  taMode?: 'monthly' | 'per_day';
  daEnabled?: boolean;
  daPercent?: number;
  commissionEnabled?: boolean;
  commissionRate?: number;
  salesTarget?: number;
  targetBonusAmount?: number;
  monthlyBonuses?: Record<string, { amount: number; label?: string }>;
}

/**
 * Computes individual staff monthly allowances (TA/DA + per-day Trip TA + Retail Sales Commission
 * + Auto Sales Target Bonus + Festival/Special Bonus) and statutory deductions (ESIC, EPF, PT, TDS).
 */
export function calculateStaffStatutoryPayroll(
  monthlySalary: number,
  earnedGross: number,
  profile?: BusinessSetupProfile | null,
  staffOverride?: StaffAllowanceOverride | null,
  dailyTaTotal = 0,
  dailyTaDays = 0,
  dailyCommissionTotal = 0,
  dailyCommissionDays = 0,
  dailySalesTotal = 0,
  ymKey?: string
): StaffStatutoryPayrollBreakdown {
  const safeDailyTa = Math.max(0, Math.round(Number(dailyTaTotal) || 0));
  const safeDailyTaDays = Math.max(0, Math.round(Number(dailyTaDays) || 0));
  const safeCommission = Math.max(
    0,
    Math.round((Number(dailyCommissionTotal) || 0) * 100) / 100
  );
  const safeCommissionDays = Math.max(
    0,
    Math.round(Number(dailyCommissionDays) || 0)
  );
  const safeSalesTotal = Math.max(0, Math.round(Number(dailySalesTotal) || 0));

  const salesTarget = Math.max(
    0,
    Math.round(Number(staffOverride?.salesTarget) || 0)
  );
  const configuredTargetBonus = Math.max(
    0,
    Math.round(Number(staffOverride?.targetBonusAmount) || 0)
  );
  const targetProgressPct =
    salesTarget > 0
      ? Math.min(999, Math.round((safeSalesTotal / salesTarget) * 100))
      : 0;
  const targetAchieved = salesTarget > 0 && safeSalesTotal >= salesTarget;
  const targetBonusAmount = targetAchieved ? configuredTargetBonus : 0;

  const monthBonusRec =
    ymKey && staffOverride?.monthlyBonuses
      ? staffOverride.monthlyBonuses[ymKey]
      : undefined;
  const festivalBonusAmount = Math.max(
    0,
    Math.round(Number(monthBonusRec?.amount) || 0)
  );
  const festivalBonusLabel =
    (monthBonusRec?.label || '').trim() || 'Festival Bonus';
  const totalBonusAmount = targetBonusAmount + festivalBonusAmount;

  const hasStaffAllowance = Boolean(
    safeDailyTa > 0 ||
      safeCommission > 0 ||
      totalBonusAmount > 0 ||
      (staffOverride?.taEnabled &&
        staffOverride.taMode !== 'per_day' &&
        (staffOverride.taAmount || 0) > 0) ||
      (staffOverride?.daEnabled && (staffOverride.daPercent || 0) > 0)
  );
  const hasBasePayOrTa =
    monthlySalary > 0 ||
    earnedGross > 0 ||
    safeDailyTa > 0 ||
    safeCommission > 0 ||
    totalBonusAmount > 0;
  if (
    (!profile && !hasStaffAllowance) ||
    !hasBasePayOrTa ||
    profile?.businessTypeId === 'landlord' ||
    profile?.businessTypeId === 'coaching'
  ) {
    return {
      hasAnyAdjustment: false,
      taAmount: 0,
      fixedTaAmount: 0,
      dailyTaAmount: 0,
      dailyTaDays: 0,
      commissionAmount: 0,
      commissionDays: 0,
      totalSalesAmount: safeSalesTotal,
      salesTarget,
      targetProgressPct,
      targetAchieved,
      targetBonusAmount: 0,
      festivalBonusAmount: 0,
      festivalBonusLabel,
      totalBonusAmount: 0,
      daAmount: 0,
      totalAllowances: 0,
      esicEmployee: 0,
      esicEmployer: 0,
      pfEmployee: 0,
      pfEmployer: 0,
      professionalTax: 0,
      tdsAmount: 0,
      totalStatutoryDeductions: 0,
      netAdjustment: 0,
      appliedDaPercent: 0,
    };
  }

  const ratio =
    monthlySalary > 0
      ? Math.min(1, Math.max(0, earnedGross / monthlySalary))
      : earnedGross > 0
        ? 1
        : 0;

  // Per-staff TA/DA takes priority over shop-wide default
  const effectiveTaEnabled =
    staffOverride?.taEnabled !== undefined
      ? staffOverride.taEnabled
      : Boolean(profile?.enableTa);
  const isPerDayTaMode = staffOverride?.taMode === 'per_day';
  const effectiveTaMonthly =
    staffOverride?.taEnabled !== undefined
      ? Math.max(0, staffOverride.taAmount || 0)
      : Math.max(0, profile?.defaultTaAmount || 0);

  const effectiveDaEnabled =
    staffOverride?.daEnabled !== undefined
      ? staffOverride.daEnabled
      : Boolean(profile?.enableDa);
  const effectiveDaPercent =
    staffOverride?.daEnabled !== undefined
      ? Math.max(0, staffOverride.daPercent || 0)
      : Math.max(0, profile?.defaultDaPercent || 0);

  // Fixed Monthly TA (skipped when staff is in Per-Day / Trip TA mode so TA only adds on trip days)
  const fixedTaAmount =
    effectiveTaEnabled && !isPerDayTaMode && effectiveTaMonthly > 0
      ? Math.round(effectiveTaMonthly * ratio)
      : 0;
  const dailyTaAmount = safeDailyTa;
  const taAmount = fixedTaAmount + dailyTaAmount;

  const daAmount =
    effectiveDaEnabled && effectiveDaPercent > 0 && earnedGross > 0
      ? Math.round((earnedGross * effectiveDaPercent) / 100)
      : 0;
  const commissionAmount = safeCommission;
  const totalAllowances =
    taAmount + daAmount + commissionAmount + totalBonusAmount;

  const grossForStatutory = Math.max(0, earnedGross + taAmount + daAmount);
  const effectiveMonthlyRef = monthlySalary > 0 ? monthlySalary : earnedGross;

  // ESIC: Applies only to employees whose monthly salary <= ₹21,000
  const esicEligibleForStaff =
    Boolean(profile?.enableEsic) &&
    effectiveMonthlyRef > 0 &&
    effectiveMonthlyRef <= 21000 &&
    grossForStatutory > 0;
  const esicEmployee = esicEligibleForStaff
    ? Math.ceil(grossForStatutory * 0.0075)
    : 0;
  const esicEmployer = esicEligibleForStaff
    ? Math.ceil(grossForStatutory * 0.0325)
    : 0;

  // EPF / PF: 12% on earned basic+DA capped at statutory ₹15,000 ceiling (or actual if lower)
  const pfWageBase = Math.min(earnedGross + daAmount, 15000);
  const pfEmployee =
    profile?.enablePf && pfWageBase > 0 ? Math.round(pfWageBase * 0.12) : 0;
  const pfEmployer =
    profile?.enablePf && pfWageBase > 0 ? Math.round(pfWageBase * 0.12) : 0;

  // Professional Tax: State-specific on earned gross
  const stateRule = getStateRule(profile?.stateCode || 'CG');
  const professionalTax =
    profile?.enablePt && grossForStatutory > 0 && effectiveMonthlyRef > 0
      ? computeMonthlyPt(effectiveMonthlyRef, stateRule)
      : 0;

  // TDS: New Tax Regime monthly deduction if staff salary > ₹1,06,250/mo
  const tdsAmount =
    profile?.enableTds && effectiveMonthlyRef > 106250
      ? computeMonthlyTds(effectiveMonthlyRef)
      : 0;

  const totalStatutoryDeductions =
    esicEmployee + pfEmployee + professionalTax + tdsAmount;
  const netAdjustment = totalAllowances - totalStatutoryDeductions;
  const hasAnyAdjustment =
    totalAllowances > 0 || totalStatutoryDeductions > 0;

  return {
    hasAnyAdjustment,
    taAmount,
    fixedTaAmount,
    dailyTaAmount,
    dailyTaDays: safeDailyTaDays,
    commissionAmount,
    commissionDays: safeCommissionDays,
    totalSalesAmount: safeSalesTotal,
    salesTarget,
    targetProgressPct,
    targetAchieved,
    targetBonusAmount,
    festivalBonusAmount,
    festivalBonusLabel,
    totalBonusAmount,
    daAmount,
    totalAllowances,
    esicEmployee,
    esicEmployer,
    pfEmployee,
    pfEmployer,
    professionalTax,
    tdsAmount,
    totalStatutoryDeductions,
    netAdjustment,
    appliedDaPercent: effectiveDaEnabled ? effectiveDaPercent : 0,
  };
}

export function buildBusinessProfileFromWizard(params: {
  businessTypeId: string;
  businessTypeLabel: string;
  businessSubType?: string;
  maxStaffCount: number;
  maxStaffSalary: number;
  stateCode: string;
  district: string;
}): BusinessSetupProfile {
  const evalRes = evaluateBusinessCompliance(params);
  return {
    businessTypeId: params.businessTypeId,
    businessTypeLabel: params.businessTypeLabel,
    businessSubType: params.businessSubType?.trim() || undefined,
    staffRangeId: inferStaffRangeId(params.maxStaffCount),
    maxStaffCount: Math.max(1, Math.round(params.maxStaffCount)),
    salaryRangeId: inferSalaryRangeId(params.maxStaffSalary),
    maxStaffSalary: Math.max(0, Math.round(params.maxStaffSalary)),
    stateCode: evalRes.stateRule.code,
    stateName: evalRes.stateRule.name,
    district: params.district.trim() || evalRes.stateRule.districts[0] || '',
    enableEsic: evalRes.esicApplies,
    enablePf: evalRes.pfApplies,
    enablePt: evalRes.ptApplies,
    enableTds: evalRes.tdsApplies,
    enableTa: evalRes.taApplies,
    enableDa: evalRes.daApplies,
    defaultTaAmount: 0,
    defaultDaPercent: 0,
    updatedAt: Date.now(),
  };
}

export function loadBusinessProfile(): BusinessSetupProfile | null {
  try {
    const raw = localStorage.getItem(BUSINESS_PROFILE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<BusinessSetupProfile>;
    if (!parsed || !parsed.stateCode || !parsed.businessTypeId) return null;
    const base = buildBusinessProfileFromWizard({
      businessTypeId: parsed.businessTypeId,
      businessTypeLabel: parsed.businessTypeLabel || 'Business',
      businessSubType: parsed.businessSubType,
      maxStaffCount: parsed.maxStaffCount || 1,
      maxStaffSalary: parsed.maxStaffSalary || 0,
      stateCode: parsed.stateCode,
      district: parsed.district || '',
    });
    return {
      ...base,
      businessSubType: parsed.businessSubType ?? base.businessSubType,
      coachingExam: parsed.coachingExam,
      coachingBatches: parsed.coachingBatches,
      coachingFeePlan: parsed.coachingFeePlan,
      landlordPropertyType: parsed.landlordPropertyType,
      hospitalityVenueType: parsed.hospitalityVenueType,
      contractorWorkType: parsed.contractorWorkType,
      businessDisplayName: parsed.businessDisplayName,
      enableTa: parsed.enableTa ?? base.enableTa,
      enableDa: parsed.enableDa ?? base.enableDa,
      defaultTaAmount: parsed.defaultTaAmount ?? base.defaultTaAmount,
      defaultDaPercent: parsed.defaultDaPercent ?? base.defaultDaPercent,
      updatedAt: parsed.updatedAt || Date.now(),
    };
  } catch {
    return null;
  }
}

export function saveBusinessProfile(
  profile: BusinessSetupProfile | null
): void {
  try {
    if (!profile) {
      localStorage.removeItem(BUSINESS_PROFILE_STORAGE_KEY);
    } else {
      localStorage.setItem(
        BUSINESS_PROFILE_STORAGE_KEY,
        JSON.stringify(profile)
      );
    }
  } catch {
    // ignore storage errors
  }
}
