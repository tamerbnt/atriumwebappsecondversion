import type {
  BusinessCategory,
  OnboardingContext,
  SupportedLanguage,
} from '../types/index';
import {
  CHANNEL_TO_MODULE_ID,
  CORE_MODULE_DEFS_BY_CATEGORY,
  CROSS_APP_MODULE_DEFS,
  VERTICAL_OPTIONAL_MODULE_DEFS,
  getConfigurableModulesForCategory,
  resolveCategoryCapabilities,
} from './categoryCapabilities';
import {
  getCategoryScreenDefs,
  type CategoryScreenDef,
} from './categoryScreens';
import { getTradePresetById, isTradeComingSoon } from './tradePresets';
import {
  isPhase2_5Enabled,
  isTasksModuleEnabled,
  isWebsitesModuleEnabled,
} from '../config/featureFlags';

export const WORKSPACE_TAILORING_VERSION = 1;

export type WebsiteSetupMode = 'build' | 'have_one' | 'not_needed';
export type LocationSetupMode = 'single' | 'multi';

export interface WorkspaceTailoringAnswers {
  locations: LocationSetupMode;
  hasTeam: boolean;
  websiteMode: WebsiteSetupMode;
  useTasks: boolean;
  categoryAnswers: Record<string, boolean>;
  moduleOverrides: Record<string, boolean>;
}

export interface TailoringInferenceInputs {
  selectedTradeId?: string | null;
  teamScale?: OnboardingContext['teamScale'] | null;
  dailyWorkflow?: OnboardingContext['dailyWorkflow'] | null;
  settlementStyle?: OnboardingContext['settlementStyle'] | null;
  primaryFrustration?: OnboardingContext['primaryFrustration'] | null;
  selectedGoalId?: string | null;
}

export interface TailoringQuestionDef {
  id: string;
  label: Record<SupportedLanguage, string>;
  hint: Record<SupportedLanguage, string>;
  /** Module IDs turned ON when true and OFF when false. */
  enableWhenTrue?: string[];
  /** Module IDs explicitly turned OFF when false (leaving default/preset untouched when true). */
  disableWhenFalse?: string[];
  /** Default boolean value when no trade preset overrides it. */
  defaultValue: boolean;
  /** Optional trade preset check that infers the starting value from preset.enabledModules / disabledModules. */
  inferFromPreset?: (enabled: ReadonlySet<string>, disabled: ReadonlySet<string>) => boolean | undefined;
}

export interface OnboardingModulePlan {
  category: BusinessCategory;
  enabledModules: string[];
  disabledModules: string[];
  activeScreens: CategoryScreenDef[];
  hiddenScreens: CategoryScreenDef[];
  hardwareFlags: {
    hidWedgeEnabled?: boolean;
    webNfcEnabled?: boolean;
  };
  workspaceTailoring: NonNullable<OnboardingContext['workspaceTailoring']>;
}

const L = (
  en: string,
  fr: string,
  ar: string
): Record<SupportedLanguage, string> => ({ en, fr, ar });

/**
 * Operational questions tailored to each of the 16 categories.
 * Every question maps directly to real module IDs or screen-gate flags in categoryCapabilities.ts.
 */
export const CATEGORY_TAILORING_QUESTIONS: Record<BusinessCategory, TailoringQuestionDef[]> = {
  pos_inventory: [
    {
      id: 'pos_tables_kds',
      label: L(
        'Table service & kitchen orders',
        'Service en salle & commandes cuisine',
        'خدمة الطاولات وطلبات المطبخ'
      ),
      hint: L(
        'Unlocks floor plan, kitchen display (KDS), and the Orders screen.',
        'Active le plan de salle, l’écran cuisine (KDS) et l’écran Commandes.',
        'يُفعّل مخطط الطاولات وشاشة المطبخ وصفحة الطلبات.'
      ),
      enableWhenTrue: ['table_floor_plan', 'kitchen_display'],
      disableWhenFalse: ['orders_kds'],
      defaultValue: false,
      inferFromPreset: (enabled, disabled) => {
        if (enabled.has('table_floor_plan') || enabled.has('kitchen_display')) return true;
        if (disabled.has('table_floor_plan') && disabled.has('kitchen_display')) return false;
        return undefined;
      },
    },
    {
      id: 'pos_stock',
      label: L(
        'Inventory & multi-depot stock',
        'Suivi de stock & dépôts',
        'متابعة المخزون والمستودعات'
      ),
      hint: L(
        'Unlocks the Inventory screen, stock counts, and supplier restocking.',
        'Active l’écran Stock, les inventaires et le réapprovisionnement.',
        'يُفعّل صفحة المخزون والجرد وإعادة التموين.'
      ),
      enableWhenTrue: ['stock', 'wms_inventory'],
      disableWhenFalse: ['inventory_stock'],
      defaultValue: true,
    },
    {
      id: 'pos_credit_book',
      label: L(
        'Customer credit tabs (Carnet)',
        'Carnet de crédit clients',
        'دفتر ديون الزبائن'
      ),
      hint: L(
        'Track trusted customer balances and deferred settlements.',
        'Gérez l’ardoise des clients habituels et les règlements différés.',
        'سجّل المبالغ الآجلة وتحصيلها لاحقاً.'
      ),
      enableWhenTrue: ['carnet_dettes'],
      defaultValue: true,
      inferFromPreset: (enabled, disabled) => {
        if (enabled.has('carnet_dettes')) return true;
        if (disabled.has('carnet_dettes')) return false;
        return undefined;
      },
    },
    {
      id: 'pos_delivery',
      label: L(
        'Delivery rounds & shipping labels',
        'Tournées de livraison & étiquettes',
        'جولات التوصيل وملصقات الشحن'
      ),
      hint: L(
        'Adds courier rounds and parcel dispatch tracking.',
        'Ajoute les tournées livreurs et le suivi des expéditions.',
        'يضيف جولات التوصيل وتتبع الطرود.'
      ),
      enableWhenTrue: ['driver_rounds', 'wilaya_tariffs'],
      defaultValue: false,
      inferFromPreset: (enabled) => (enabled.has('driver_rounds') ? true : undefined),
    },
  ],
  membership_session: [
    {
      id: 'mem_classes',
      label: L(
        'Group classes & court booking',
        'Cours collectifs & réservation terrains',
        'الحصص الجماعية وحجز الملاعب'
      ),
      hint: L(
        'Unlocks the Classes & Schedule screen with coach rosters.',
        'Active le planning des cours, coachs et créneaux.',
        'يُفعّل جدول الحصص والمدربين والملاعب.'
      ),
      enableWhenTrue: ['coach_schedule', 'court_resource_booking'],
      defaultValue: true,
    },
    {
      id: 'mem_proshop',
      label: L(
        'Front-desk pro shop & drinks',
        'Boutique comptoir & boissons',
        'متجر النادي والمشروبات'
      ),
      hint: L(
        'Unlocks the Pro Shop counter for supplements, gear, and day passes.',
        'Active la vente de boissons, compléments et pass journée.',
        'يُفعّل نقطة البيع للمشروبات والملحقات.'
      ),
      enableWhenTrue: ['pro_shop'],
      defaultValue: true,
    },
  ],
  appointment_service: [
    {
      id: 'appt_chairs',
      label: L(
        'Live walk-in chair board',
        'Tableau fauteuils & cabines en direct',
        'لوحة الكراسي والغرف المباشرة'
      ),
      hint: L(
        'Manage walk-in stations and real-time chair turnaround.',
        'Suivez l’occupation des fauteuils et cabines en temps réel.',
        'تابع حالة الكراسي والغرف في الوقت الفعلي.'
      ),
      enableWhenTrue: ['chair_board'],
      defaultValue: true,
    },
    {
      id: 'appt_commissions',
      label: L(
        'Practitioner commissions',
        'Commissions des prestataires',
        'عمولات الموظفين والأخصائيين'
      ),
      hint: L(
        'Automatically calculate staff percentage payouts per service.',
        'Calcul automatique des rétrocessions sur prestations réalisées.',
        'حساب تلقائي لنسب العمولات على الخدمات.'
      ),
      enableWhenTrue: ['commissions'],
      defaultValue: true,
    },
    {
      id: 'appt_retail',
      label: L(
        'Service catalog & retail products',
        'Catalogue prestations & vente produits',
        'قائمة الخدمات وبيع المنتجات'
      ),
      hint: L(
        'Unlocks the Services, Packs & Retail screen.',
        'Active l’écran Prestations, forfaits et boutique.',
        'يُفعّل شاشة الخدمات والباقات والمبيعات.'
      ),
      enableWhenTrue: ['service_catalog', 'stock'],
      defaultValue: true,
    },
  ],
  project_milestone: [
    {
      id: 'pm_print_bat',
      label: L(
        'Print production & BAT proofing',
        'Impression, PLV & validation BAT',
        'الطباعة واعتماد ملفات BAT'
      ),
      hint: L(
        'Turn off if you run a purely digital, software, or consulting agency.',
        'Désactivez si vous êtes une agence digitale, conseil ou logiciel.',
        'أوقفه إذا كانت وكالتك رقمية أو استشارية فقط.'
      ),
      enableWhenTrue: ['posm_print', 'bat_proofing'],
      defaultValue: false,
      inferFromPreset: (enabled, disabled) => {
        if (enabled.has('posm_print') || enabled.has('bat_proofing')) return true;
        if (disabled.has('posm_print') && disabled.has('bat_proofing')) return false;
        return undefined;
      },
    },
    {
      id: 'pm_studio',
      label: L(
        'Creative Studio Kanban',
        'Studio créatif & Kanban',
        'استوديو التصميم ولوحة Kanban'
      ),
      hint: L(
        'Unlocks the Studio production queue and artwork brief uploads.',
        'Active l’écran Studio, la file créative et le dépôt maquettes.',
        'يُفعّل شاشة الاستوديو ومتابعة التصاميم.'
      ),
      enableWhenTrue: ['gantt_timeline'],
      disableWhenFalse: ['pm_studio'],
      defaultValue: true,
    },
    {
      id: 'pm_field_ops',
      label: L(
        'Field crew, missions & talents',
        'Missions terrain & vivier talents',
        'المهام الميدانية والمواهب'
      ),
      hint: L(
        'Adds Field Ops, Talents directory, and field attendance.',
        'Ajoute les écrans Missions terrain et Vivier Talents.',
        'يضيف شاشات المهام الميدانية وبنك المواهب.'
      ),
      disableWhenFalse: ['pm_field_ops'],
      defaultValue: false,
      inferFromPreset: (enabled) => (enabled.has('field_checkins') ? true : undefined),
    },
    {
      id: 'pm_equipment',
      label: L(
        'Equipment & stock tracking',
        'Suivi matériel & stock',
        'تتبع المعدات والمخزون'
      ),
      hint: L(
        'Unlocks the Equipment inventory and custody tags screen.',
        'Active l’écran Matériel et le suivi de dotation.',
        'يُفعّل شاشة جرد المعدات والعهدة.'
      ),
      enableWhenTrue: ['stock'],
      defaultValue: false,
    },
  ],
  rental_booking: [
    {
      id: 'rental_vehicles',
      label: L(
        'Vehicle fleet & mileage logs',
        'Parc automobile & kilométrage',
        'أسطول السيارات والعداد'
      ),
      hint: L(
        'Plates, fuel checks, damage inspections, and insurance alerts.',
        'Matricules, niveaux carburant, états des lieux et assurances.',
        'سجل المركبات والوقود والتأمين.'
      ),
      enableWhenTrue: ['car_fleet_records'],
      defaultValue: false,
      inferFromPreset: (enabled) => (enabled.has('car_fleet_records') ? true : undefined),
    },
    {
      id: 'rental_coworking',
      label: L(
        'Coworking desks & hour packs',
        'Bureaux coworking & packs d’heures',
        'مكاتب العمل المشترك والساعات'
      ),
      hint: L(
        'Shared desk plans and deductible hourly credits.',
        'Abonnements postes partagés et décompte d’heures.',
        'اشتراكات المساحات المشتركة وتقليص الساعات.'
      ),
      enableWhenTrue: ['coworking_desks'],
      defaultValue: false,
      inferFromPreset: (enabled) => (enabled.has('coworking_desks') ? true : undefined),
    },
    {
      id: 'rental_serial',
      label: L(
        'Serialized equipment & gear',
        'Matériel numéroté & numéros de série',
        'العتاد بالأرقام التسلسلية'
      ),
      hint: L(
        'Track cameras, speakers, and tools by serial number.',
        'Suivi entrée/sortie d’équipements par numéro de série.',
        'متابعة خروج وعودة المعدات بالرقم التسلسلي.'
      ),
      enableWhenTrue: ['asset_serial_checkout'],
      defaultValue: false,
      inferFromPreset: (enabled) => (enabled.has('asset_serial_checkout') ? true : undefined),
    },
  ],
  education_cohort: [
    {
      id: 'edu_canteen_bus',
      label: L(
        'Canteen & school bus routes',
        'Cantine & transport scolaire',
        'الإطعام والنقل المدرسي'
      ),
      hint: L(
        'For K-12 schools running monthly meals or bus stops.',
        'Pour les écoles gérant les repas ou le ramassage scolaire.',
        'للمدارس التي تدير المطعم أو النقل المدرسي.'
      ),
      enableWhenTrue: ['k12_canteen_transport'],
      defaultValue: false,
      inferFromPreset: (enabled) => (enabled.has('k12_canteen_transport') ? true : undefined),
    },
    {
      id: 'edu_driving',
      label: L(
        'Driving hours & exam log',
        'Heures de conduite & examens',
        'ساعات السياقة والامتحانات'
      ),
      hint: L(
        'Dedicated to driving schools (Code, Créneau, Circulation).',
        'Dédié aux auto-écoles (Code, Créneau, Circulation).',
        'مخصص لمدارس تعليم السياقة.'
      ),
      enableWhenTrue: ['driving_hours_log'],
      defaultValue: false,
      inferFromPreset: (enabled) => (enabled.has('driving_hours_log') ? true : undefined),
    },
    {
      id: 'edu_certificates',
      label: L(
        'Official graduation certificates',
        'Émission de certificats & attestations',
        'إصدار الشهادات الرسمية'
      ),
      hint: L(
        'Generate numbered certificates once attendance/grades pass.',
        'Générez les attestations après validation d’assiduité.',
        'إصدار شهادات التخرج المستوفية للشروط.'
      ),
      enableWhenTrue: ['certificates'],
      defaultValue: true,
    },
  ],
  freelance_solo: [
    {
      id: 'fl_ifu',
      label: L(
        'Auto-entrepreneur IFU ceiling tracker',
        'Suivi plafond IFU Auto-Entrepreneur',
        'متابعة سقف المقاول الذاتي'
      ),
      hint: L(
        'Monitors the annual 5M DZD limit and tax reserves.',
        'Surveille le plafond annuel 5M DZD et les provisions.',
        'مراقبة سقف المعاملات السنوي والضرائب.'
      ),
      enableWhenTrue: ['auto_entrepreneur_ceiling'],
      defaultValue: true,
    },
    {
      id: 'fl_translation',
      label: L(
        'Sworn translation register',
        'Registre de traduction assermentée',
        'سجل الترجمة الرسمية'
      ),
      hint: L(
        'Adds official repertory numbering and per-page billing.',
        'Ajoute le répertoire officiel et le tarif mot/page.',
        'يضيف السجل الرسمي وتسعير الصفحات.'
      ),
      enableWhenTrue: ['sworn_translation_register'],
      defaultValue: false,
      inferFromPreset: (enabled) => (enabled.has('sworn_translation_register') ? true : undefined),
    },
    {
      id: 'fl_photo',
      label: L(
        'Photo shoots & client galleries',
        'Séances photo & galeries clients',
        'جلسات التصوير وتسليم المعارض'
      ),
      hint: L(
        'Session planning and delivered client gallery links.',
        'Planning shootings et liens de livraison galeries.',
        'تنظيم جلسات التصوير وروابط التسليم.'
      ),
      enableWhenTrue: ['photo_shoot_booking'],
      defaultValue: false,
      inferFromPreset: (enabled) => (enabled.has('photo_shoot_booking') ? true : undefined),
    },
  ],
  trading_commercial: [
    {
      id: 'tr_wms',
      label: L(
        'Multi-depot warehouse & lots',
        'Multi-dépôts & lots FEFO',
        'تعدد المستودعات والدفعات'
      ),
      hint: L(
        'Unlocks the Inventory screen with depot transfers and expiry lots.',
        'Active l’écran Stock, transferts inter-dépôts et lots.',
        'يُفعّل شاشة المخزون والتحويلات والدفعات.'
      ),
      enableWhenTrue: ['stock', 'wms_inventory'],
      defaultValue: true,
    },
    {
      id: 'tr_credit_cheques',
      label: L(
        'B2B credit limits & cheques',
        'Plafonds crédit & chèques/traites',
        'سقف الائتمان والشيكات'
      ),
      hint: L(
        'Enforce client exposure caps and track bank due dates.',
        'Contrôlez les encours clients et échéances bancaires.',
        'مراقبة سقف الدين وتواريخ استحقاق الشيكات.'
      ),
      enableWhenTrue: ['b2b_credit_control', 'cheques_traites'],
      defaultValue: true,
    },
    {
      id: 'tr_driver_rounds',
      label: L(
        'Distribution delivery rounds',
        'Tournées de livraison camions',
        'جولات التوزيع التجارية'
      ),
      hint: L(
        'Assign wholesale BL batches to vans and route collections.',
        'Affectez vos BL aux tournées livreurs et encaissements.',
        'توزيع طلبيات الجملة على الشاحنات.'
      ),
      enableWhenTrue: ['driver_rounds', 'wilaya_tariffs'],
      defaultValue: false,
      inferFromPreset: (enabled) => (enabled.has('driver_rounds') ? true : undefined),
    },
  ],
  medical_clinic: [
    {
      id: 'med_agenda',
      label: L(
        'Appointment agenda (booked slots)',
        'Agenda de rendez-vous planifiés',
        'أجندة المواعيد المسبقة'
      ),
      hint: L(
        'Turn off if you only run walk-in waiting room triage.',
        'Désactivez si vous fonctionnez uniquement en salle d’attente.',
        'أوقفه إذا كنت تعمل بقائمة الانتظار فقط.'
      ),
      disableWhenFalse: ['clinic_agenda'],
      defaultValue: true,
    },
    {
      id: 'med_chifa',
      label: L(
        'CNAS / Chifa reimbursement claims',
        'Tiers-payant CNAS / Chifa',
        'تصفيات الضمان الاجتماعي شفاء'
      ),
      hint: L(
        'Track Chifa bordereaux and social security settlements.',
        'Suivi des bordereaux Chifa et remboursements CNAS.',
        'إعداد كشوف الشفاء ومتابعة التعويضات.'
      ),
      enableWhenTrue: ['chifa_claims'],
      defaultValue: true,
    },
    {
      id: 'med_splits',
      label: L(
        'Multi-doctor fee splits',
        'Rétrocessions entre praticiens',
        'توزيع أتعاب الأطباء'
      ),
      hint: L(
        'Calculate clinic vs. doctor revenue shares automatically.',
        'Calcul automatique des quotes-parts praticiens.',
        'حساب حصص الأطباء وتسويتها تلقائياً.'
      ),
      enableWhenTrue: ['practitioner_splits'],
      defaultValue: false,
      inferFromPreset: (enabled) => (enabled.has('practitioner_splits') ? true : undefined),
    },
  ],
  auto_garage: [
    {
      id: 'gar_parts',
      label: L(
        'Spare parts stock & counter',
        'Stock pièces détachées (PR)',
        'مخزون قطع الغيار'
      ),
      hint: L(
        'Turn off for detailing/wash bays that don’t stock parts.',
        'Désactivez pour lavage/detailing sans magasin de pièces.',
        'أوقفه لورشات الغسيل أو التلميع دون مخزون قطع.'
      ),
      enableWhenTrue: ['stock'],
      disableWhenFalse: ['parts_purchasing'],
      defaultValue: true,
    },
    {
      id: 'gar_insurance',
      label: L(
        'Body-shop insurance claims',
        'Dossiers sinistres assurance',
        'ملفات حوادث التأمين'
      ),
      hint: L(
        'Expert appraisals, insurer approvals, and chassis photos.',
        'Devis expertise, accords assureurs et photos sinistres.',
        'محاضر الخبراء وموافقات شركات التأمين.'
      ),
      enableWhenTrue: ['insurance_claims'],
      defaultValue: false,
      inferFromPreset: (enabled) => (enabled.has('insurance_claims') ? true : undefined),
    },
    {
      id: 'gar_fleets',
      label: L(
        'Corporate fleet billing',
        'Facturation flottes entreprises',
        'فوترة أساطيل الشركات'
      ),
      hint: L(
        'Consolidated periodic statements for company vehicle fleets.',
        'Relevés mensuels groupés pour flottes professionnelles.',
        'فواتير مجمعة دورية لمركبات الشركات.'
      ),
      enableWhenTrue: ['fleet_billing'],
      defaultValue: true,
    },
  ],
  real_estate: [
    {
      id: 're_visits',
      label: L(
        'Scheduled viewings & handovers',
        'Visites programmées & états des lieux',
        'المعاينات وتسليم المفاتيح'
      ),
      hint: L(
        'Unlocks the Visits inspection screen and GPS handover reports.',
        'Active l’écran Visites et les états des lieux.',
        'يُفعّل شاشة الزيارات ومحاضر التسليم.'
      ),
      disableWhenFalse: ['visits_gps_pv'],
      defaultValue: true,
    },
    {
      id: 're_vefa',
      label: L(
        'VEFA property development',
        'Promotion immobilière VEFA',
        'الترقية العقارية VEFA'
      ),
      hint: L(
        'Off-plan building blocks and staged milestone tranches.',
        'Programmes neufs, lots sur plan et appels de tranches.',
        'مشاريع الترقية العقارية والدفعات المرحلية.'
      ),
      enableWhenTrue: ['developer_programs_vefa'],
      defaultValue: false,
      inferFromPreset: (enabled) => (enabled.has('developer_programs_vefa') ? true : undefined),
    },
    {
      id: 're_syndic',
      label: L(
        'Syndic & co-ownership charges',
        'Syndic & appels de charges',
        'إدارة الملكية المشتركة'
      ),
      hint: L(
        'Shared building maintenance calls, quotas, and assemblies.',
        'Appels de fonds copropriété, tantièmes et assemblées.',
        'أعباء العمارة المشتركة والجمعيات.'
      ),
      enableWhenTrue: ['syndic_copro_calls'],
      defaultValue: false,
      inferFromPreset: (enabled) => (enabled.has('syndic_copro_calls') ? true : undefined),
    },
  ],
  manufacturing_production: [
    {
      id: 'mfg_cutting',
      label: L(
        'Cutting plan optimizer',
        'Optimiseur de découpe & chutes',
        'مخطط القص وتقليل الهدر'
      ),
      hint: L(
        'For wood, aluminum, glass, or textile dimensions.',
        'Pour bois, alu, verre ou textile avec calcul des chutes.',
        'للخشب والألمنيوم والنسيج وحساب البقايا.'
      ),
      enableWhenTrue: ['dimension_cutting_optimizer'],
      defaultValue: false,
      inferFromPreset: (enabled) => (enabled.has('dimension_cutting_optimizer') ? true : undefined),
    },
    {
      id: 'mfg_andon',
      label: L(
        'Shopfloor Andon alerts',
        'Alertes Andon pannes machines',
        'تنبيهات أعطال الآلات Andon'
      ),
      hint: L(
        'Instant machine downtime escalation and maintenance tickets.',
        'Remontée pannes machines en direct et maintenance.',
        'التبليغ الفوري عن أعطال خط الإنتاج.'
      ),
      enableWhenTrue: ['andon_alerts'],
      defaultValue: true,
    },
    {
      id: 'mfg_piece_rate',
      label: L(
        'Piece-rate operator bonuses',
        'Primes rendement à la pièce',
        'مكافآت الإنتاج بالقطعة'
      ),
      hint: L(
        'Tie validated batch output to operator payroll bonuses.',
        'Liez les quantités produites conformes aux primes.',
        'حساب مكافآت العمال حسب الكمية المنتجة.'
      ),
      enableWhenTrue: ['piece_rate_payroll'],
      defaultValue: false,
    },
  ],
  legal_accounting: [
    {
      id: 'leg_hearings',
      label: L(
        'Court hearings & deadlines',
        'Audiences & délais judiciaires',
        'الجلسات والآجال القضائية'
      ),
      hint: L(
        'Turn off for advisory or pure accounting firms without court dates.',
        'Désactivez pour un cabinet comptable sans audiences.',
        'أوقفه لمكاتب المحاسبة دون جلسات محاكم.'
      ),
      enableWhenTrue: ['hearings_deadlines'],
      defaultValue: true,
    },
    {
      id: 'leg_escrow',
      label: L(
        'CARPA / client escrow ledger',
        'Comptes séquestre & fonds clients',
        'حسابات الأمانات والودائع'
      ),
      hint: L(
        'Segregated trust balances and guarded disbursements.',
        'Suivi séparé des fonds clients et décaissements.',
        'حفظ ومراقبة ودائع الموكلين.'
      ),
      enableWhenTrue: ['carpa_escrow'],
      defaultValue: true,
    },
    {
      id: 'leg_g50',
      label: L(
        'Multi-client G50 & tax filings',
        'Suivi G50 & liasses fiscales clients',
        'التصريحات الجبائية G50 للعملاء'
      ),
      hint: L(
        'Monthly G50 calendar across all accounting mandates.',
        'Calendrier mensuel G50 et bilans multi-dossiers.',
        'متابعة التصريحات الشهرية لملفات العملاء.'
      ),
      enableWhenTrue: ['g50_liasse_prep'],
      defaultValue: false,
      inferFromPreset: (enabled) => (enabled.has('g50_liasse_prep') ? true : undefined),
    },
  ],
  logistics_delivery: [
    {
      id: 'log_driver_pay',
      label: L(
        'Driver commissions & payroll',
        'Paie & commissions livreurs',
        'مستحقات وعمولات السائقين'
      ),
      hint: L(
        'Separate courier payouts from merchant COD settlements.',
        'Sépare la paie livreurs des virements marchands COD.',
        'فصل رواتب السائقين عن تسويات التجار.'
      ),
      enableWhenTrue: ['driver_payroll'],
      defaultValue: true,
    },
    {
      id: 'log_cold_chain',
      label: L(
        'Cold chain temperature logs',
        'Chaîne du froid & températures',
        'مراقبة سلسلة التبريد'
      ),
      hint: L(
        'Refrigerated truck sensor tracking and excursion alerts.',
        'Relevés camions frigorifiques et alertes seuils.',
        'تسجيل حرارة الشاحنات المبردة.'
      ),
      enableWhenTrue: ['cold_chain_temp_logs'],
      defaultValue: false,
    },
  ],
  construction_contractor: [
    {
      id: 'con_tenders',
      label: L(
        'Public tenders, BOQ & guarantees',
        'Appels d’offres, DQE & cautions',
        'المناقصات وجداول الكميات'
      ),
      hint: L(
        'Unlocks the Estimates screen for BPU/DQE tender studies.',
        'Active l’écran Devis pour les études BPU/DQE.',
        'يُفعّل شاشة الكميات ودراسة المناقصات.'
      ),
      enableWhenTrue: ['full_boq_tenders'],
      defaultValue: true,
      inferFromPreset: (enabled, disabled) => {
        if (enabled.has('full_boq_tenders')) return true;
        if (disabled.has('full_boq_tenders')) return false;
        return undefined;
      },
    },
    {
      id: 'con_cacobatph',
      label: L(
        'Daily site workers & CACOBATPH',
        'Pointage ouvriers & CACOBATPH',
        'العمال اليوميون وكاكوبات'
      ),
      hint: L(
        'Weekly pay runs and weather stop dossiers.',
        'Paie hebdomadaire et dossiers intempéries CACOBATPH.',
        'كشوف الحضور والتوقف الجوي.'
      ),
      enableWhenTrue: ['daily_workers_cacobatph'],
      defaultValue: true,
    },
    {
      id: 'con_hse',
      label: L(
        'HSE safety inspections',
        'Contrôles sécurité HSE & incidents',
        'السلامة المهنية HSE والحوادث'
      ),
      hint: L(
        'Daily PPE checks and incident logging.',
        'Rondes sécurité EPI et registre d’incidents.',
        'فحوصات السلامة اليومية وتقارير الحوادث.'
      ),
      enableWhenTrue: ['safety_hse'],
      defaultValue: true,
    },
  ],
  agriculture_farming: [
    {
      id: 'agr_livestock',
      label: L(
        'Livestock & herd registry',
        'Cheptel & élevage',
        'سجل المواشي والتربية'
      ),
      hint: L(
        'Turn off for crop-only farms or orchards.',
        'Désactivez pour une exploitation 100 % végétale.',
        'أوقفه للمزارع النباتية فقط.'
      ),
      disableWhenFalse: ['livestock_registry'],
      defaultValue: false,
      inferFromPreset: (enabled) => (enabled.has('onil_dairy_milk_tank') ? true : undefined),
    },
    {
      id: 'agr_dairy',
      label: L(
        'ONIL dairy & milk collection',
        'Collecte lait ONIL & primes',
        'تجميع الحليب ودعم ONIL'
      ),
      hint: L(
        'Daily milking logs and ONIL subsidy bordereaux.',
        'Traites journalières et bordereaux prime ONIL.',
        'تسجيل الحلب اليومي وكشوف الدعم.'
      ),
      enableWhenTrue: ['onil_dairy_milk_tank'],
      defaultValue: false,
      inferFromPreset: (enabled, disabled) => {
        if (enabled.has('onil_dairy_milk_tank')) return true;
        if (disabled.has('onil_dairy_milk_tank')) return false;
        return undefined;
      },
    },
    {
      id: 'agr_cold_storage',
      label: L(
        'Cold storage chambers',
        'Chambres froides & conservation',
        'غرف التبريد والتخزين'
      ),
      hint: L(
        'Track stored tonnage, crates, and chamber temperatures.',
        'Tonnage conservé, palox et relevés de température.',
        'متابعة كميات المحاصيل وحرارة التبريد.'
      ),
      enableWhenTrue: ['cold_storage'],
      defaultValue: true,
    },
  ],
};

/**
 * Derive smart default tailoring answers from Steps 1–7 so users never re-answer what we already know.
 */
export function buildDefaultTailoringAnswers(
  category: BusinessCategory,
  inputs: TailoringInferenceInputs
): WorkspaceTailoringAnswers {
  const isSoloScale = inputs.teamScale === 'solo' || category === 'freelance_solo';
  const isLargeScale = inputs.teamScale === 'large';

  const preset =
    inputs.selectedTradeId && !isTradeComingSoon(inputs.selectedTradeId)
      ? getTradePresetById(inputs.selectedTradeId, category)
      : undefined;
  const presetEnabled = new Set<string>(
    preset && preset.category === category ? preset.enabledModules || [] : []
  );
  const presetDisabled = new Set<string>(
    preset && preset.category === category ? preset.disabledModules || [] : []
  );

  const categoryAnswers: Record<string, boolean> = {};
  for (const q of CATEGORY_TAILORING_QUESTIONS[category] || []) {
    const inferred = q.inferFromPreset?.(presetEnabled, presetDisabled);
    categoryAnswers[q.id] = inferred !== undefined ? inferred : q.defaultValue;
  }

  return {
    locations: isLargeScale ? 'multi' : 'single',
    hasTeam: !isSoloScale,
    websiteMode: isSoloScale ? 'not_needed' : 'build',
    useTasks: !isSoloScale,
    categoryAnswers,
    moduleOverrides: {},
  };
}

/**
 * Preserve universal choices when switching category mid-onboarding,
 * while resetting category-specific answers and stale module overrides.
 */
export function mergeTailoringForCategorySwitch(
  prev: WorkspaceTailoringAnswers | null,
  nextCategory: BusinessCategory,
  inputs: TailoringInferenceInputs
): WorkspaceTailoringAnswers {
  const fresh = buildDefaultTailoringAnswers(nextCategory, inputs);
  if (!prev) return fresh;
  return {
    locations: prev.locations,
    hasTeam: prev.hasTeam,
    websiteMode: prev.websiteMode,
    useTasks: prev.useTasks,
    categoryAnswers: fresh.categoryAnswers,
    moduleOverrides: {},
  };
}

/**
 * Build the complete module plan using strict precedence:
 * 1. Category defaults -> 2. Trade preset -> 3. Universal answers -> 4. Category answers -> 5. Manual overrides
 */
export function buildOnboardingModulePlan(
  category: BusinessCategory,
  answers: WorkspaceTailoringAnswers,
  inputs: TailoringInferenceInputs & { accountId?: string | null }
): OnboardingModulePlan {
  const enabled = new Set<string>();
  const disabled = new Set<string>();

  const setModule = (id: string, active: boolean) => {
    if (!id) return;
    if (active) {
      enabled.add(id);
      disabled.delete(id);
    } else {
      disabled.add(id);
      enabled.delete(id);
    }
  };

  // 1. Category & cross-app defaults
  for (const mod of CROSS_APP_MODULE_DEFS) {
    if (mod.categories && !mod.categories.includes(category)) continue;
    const isDefaultOn = Boolean(mod.defaultEnabled || mod.defaultOnCategories?.includes(category));
    if (isDefaultOn) enabled.add(mod.id);
  }
  for (const core of CORE_MODULE_DEFS_BY_CATEGORY[category] || []) {
    enabled.add(core.id);
  }
  for (const vMod of VERTICAL_OPTIONAL_MODULE_DEFS) {
    if (vMod.categories && !vMod.categories.includes(category)) continue;
    if (vMod.defaultEnabled) enabled.add(vMod.id);
  }

  // 2. Trade preset overlay (when applicable)
  const preset =
    inputs.selectedTradeId && !isTradeComingSoon(inputs.selectedTradeId)
      ? getTradePresetById(inputs.selectedTradeId, category)
      : undefined;
  if (preset && preset.category === category) {
    for (const m of preset.enabledModules || []) setModule(m, true);
    for (const m of preset.disabledModules || []) setModule(m, false);
  }

  // 3. Universal workspace answers
  if (isPhase2_5Enabled()) {
    setModule('bi_reports', answers.locations === 'multi');
  }
  setModule('staff', answers.hasTeam);
  if (!answers.hasTeam) {
    setModule(CHANNEL_TO_MODULE_ID.staffBadgeCr80, false);
  }
  if (isWebsitesModuleEnabled(inputs.accountId)) {
    setModule('website', answers.websiteMode === 'build');
  }
  if (isTasksModuleEnabled(inputs.accountId)) {
    setModule('tasks', answers.useTasks);
  }

  // 4. Category-specific answers
  const questions = CATEGORY_TAILORING_QUESTIONS[category] || [];
  for (const q of questions) {
    const val =
      answers.categoryAnswers[q.id] !== undefined
        ? answers.categoryAnswers[q.id]
        : q.defaultValue;
    if (q.enableWhenTrue) {
      for (const m of q.enableWhenTrue) {
        setModule(m, val);
      }
    }
    if (!val && q.disableWhenFalse) {
      for (const m of q.disableWhenFalse) {
        setModule(m, false);
      }
    } else if (val && q.disableWhenFalse) {
      for (const m of q.disableWhenFalse) {
        disabled.delete(m);
      }
    }
  }

  // 5. Explicit manual overrides from "Fine-tune individual modules"
  const configurable = getConfigurableModulesForCategory(category);
  const eligibleIds = new Set<string>([
    ...configurable.crossApp.map((m) => m.id),
    ...configurable.verticalPacks.map((m) => m.id),
    ...configurable.channels.map((c) => c.id),
  ]);
  for (const [modId, active] of Object.entries(answers.moduleOverrides || {})) {
    if (!eligibleIds.has(modId)) continue;
    setModule(modId, active);
  }

  // Respect global feature flags strictly so disabled flags never appear enabled
  if (!isPhase2_5Enabled()) setModule('bi_reports', false);
  if (!isTasksModuleEnabled(inputs.accountId)) setModule('tasks', false);
  if (!isWebsitesModuleEnabled(inputs.accountId)) setModule('website', false);

  // Core locked modules always remain active
  for (const core of CORE_MODULE_DEFS_BY_CATEGORY[category] || []) {
    setModule(core.id, true);
  }

  const enabledModules = Array.from(enabled);
  const disabledModules = Array.from(disabled);

  const workspaceTailoring: NonNullable<OnboardingContext['workspaceTailoring']> = {
    version: WORKSPACE_TAILORING_VERSION,
    origin: 'onboarding',
    locations: answers.locations,
    hasTeam: answers.hasTeam,
    websiteMode: answers.websiteMode,
    useTasks: answers.useTasks,
    categoryAnswers: { ...answers.categoryAnswers },
    moduleOverrides: { ...answers.moduleOverrides },
    answeredAt: new Date().toISOString(),
  };

  // Compute live sidebar preview using the exact same resolver as Sidebar + routePermissions
  const previewConfig = {
    category,
    enabledModules,
    disabledModules,
    onboardingContext: {
      selectedTradeId: inputs.selectedTradeId || undefined,
      workspaceTailoring,
    },
  };
  const capabilities = resolveCategoryCapabilities(category, 'owner', previewConfig);
  const allScreens = getCategoryScreenDefs(category, { accountId: inputs.accountId });

  const activeScreens: CategoryScreenDef[] = [];
  const hiddenScreens: CategoryScreenDef[] = [];

  for (const screen of allScreens) {
    if (screen.id === 'bi_reports' && !isPhase2_5Enabled()) continue;
    if (screen.id === 'tasks' && !isTasksModuleEnabled(inputs.accountId)) continue;
    if (screen.id === 'website' && !isWebsitesModuleEnabled(inputs.accountId)) continue;
    if (screen.id === 'settings' || capabilities.isScreenEnabledByModules(screen.id)) {
      activeScreens.push(screen);
    } else {
      hiddenScreens.push(screen);
    }
  }

  const hardwareFlags: OnboardingModulePlan['hardwareFlags'] = {};
  if (CHANNEL_TO_MODULE_ID.usbHid in (answers.moduleOverrides || {})) {
    hardwareFlags.hidWedgeEnabled = Boolean(answers.moduleOverrides[CHANNEL_TO_MODULE_ID.usbHid]);
  }
  if (CHANNEL_TO_MODULE_ID.webNfc in (answers.moduleOverrides || {})) {
    hardwareFlags.webNfcEnabled = Boolean(answers.moduleOverrides[CHANNEL_TO_MODULE_ID.webNfc]);
  }

  return {
    category,
    enabledModules,
    disabledModules,
    activeScreens,
    hiddenScreens,
    hardwareFlags,
    workspaceTailoring,
  };
}
