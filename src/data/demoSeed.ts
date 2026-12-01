import type {
  Appointment,
  Category,
  Doctor,
  InventoryBatch,
  InventoryItem,
  Operation,
  OperationExecution,
  OperationItem,
  Patient,
  StockMovement,
  SupportedLanguage,
} from '../types';

const DEMO_USER_ID = 'demo-clinic-user';

function formatOffsetDate(daysFromToday: number): string {
  const date = new Date();
  date.setDate(date.getDate() + daysFromToday);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function isoOffsetDays(daysFromToday: number): string {
  const date = new Date();
  date.setDate(date.getDate() + daysFromToday);
  return date.toISOString();
}

export function buildDefaultCategories(
  userId: string,
  language: SupportedLanguage = 'pt'
): Category[] {
  const labels: Record<SupportedLanguage, [string, string, string, string, string]> = {
    pt: [
      'Medicamentos',
      'Materiais Descartáveis',
      'EPI / Proteção',
      'Laboratório & Diagnóstico',
      'Higiene & Esterilização',
    ],
    en: [
      'Medications',
      'Disposable Supplies',
      'PPE / Protective Gear',
      'Lab & Diagnostics',
      'Cleaning & Sterilization',
    ],
    es: [
      'Medicamentos',
      'Insumos Descartables',
      'EPP / Protección',
      'Laboratorio y Diagnóstico',
      'Limpieza y Esterilización',
    ],
  };

  const names = labels[language] ?? labels.pt;
  const now = new Date().toISOString();

  return [
    { id: 'cat-meds', user_id: userId, name: names[0], color: 'sky', icon: 'pill', created_at: now },
    { id: 'cat-disp', user_id: userId, name: names[1], color: 'emerald', icon: 'syringe', created_at: now },
    { id: 'cat-ppe', user_id: userId, name: names[2], color: 'purple', icon: 'shield', created_at: now },
    { id: 'cat-lab', user_id: userId, name: names[3], color: 'amber', icon: 'flask', created_at: now },
    { id: 'cat-clean', user_id: userId, name: names[4], color: 'rose', icon: 'sparkles', created_at: now },
  ];
}

export function createDemoSeedData(language: SupportedLanguage = 'pt'): {
  categories: Category[];
  items: InventoryItem[];
  batches: InventoryBatch[];
  movements: StockMovement[];
} {
  const now = new Date().toISOString();
  const categories = buildDefaultCategories(DEMO_USER_ID, language);

  const items: InventoryItem[] = [
    {
      id: 'item-lidocaine',
      user_id: DEMO_USER_ID,
      category_id: 'cat-meds',
      sku: 'MED-001',
      name: 'Lidocaína 2% s/ Vasoconstritor 20ml',
      unit: 'frasco',
      min_stock: 12,
      current_stock: 28,
      unit_cost: 18.5,
      storage_location: 'Armário A1 — Refrigerado',
      supplier: 'MedFar Distribuidora',
      is_active: true,
      created_at: now,
    },
    {
      id: 'item-syringe',
      user_id: DEMO_USER_ID,
      category_id: 'cat-disp',
      sku: 'DES-014',
      name: 'Seringa Descartável 5ml c/ Agulha',
      unit: 'cx',
      min_stock: 10,
      current_stock: 6,
      unit_cost: 42.0,
      storage_location: 'Prateleira B2',
      supplier: 'BioSupply Saúde',
      is_active: true,
      created_at: now,
    },
    {
      id: 'item-gloves',
      user_id: DEMO_USER_ID,
      category_id: 'cat-ppe',
      sku: 'EPI-009',
      name: 'Luva Nitrílica Sem Pó (M)',
      unit: 'cx',
      min_stock: 15,
      current_stock: 34,
      unit_cost: 36.9,
      storage_location: 'Estoque Central C1',
      supplier: 'SafeCare Medical',
      is_active: true,
      created_at: now,
    },
    {
      id: 'item-test-kit',
      user_id: DEMO_USER_ID,
      category_id: 'cat-lab',
      sku: 'LAB-022',
      name: 'Tiras Glicemia Capilar (50 un)',
      unit: 'pct',
      min_stock: 8,
      current_stock: 14,
      unit_cost: 64.0,
      storage_location: 'Bancada Lab D1',
      supplier: 'DiagnoLab Brasil',
      is_active: true,
      created_at: now,
    },
    {
      id: 'item-chlorhexidine',
      user_id: DEMO_USER_ID,
      category_id: 'cat-clean',
      sku: 'HIG-005',
      name: 'Clorexidina Alcoólica 0,5% 1L',
      unit: 'frasco',
      min_stock: 6,
      current_stock: 0,
      unit_cost: 29.5,
      storage_location: 'Sala de Esterilização',
      supplier: 'CleanMed Hospitalar',
      is_active: true,
      created_at: now,
    },
  ];

  const batches: InventoryBatch[] = [
    {
      id: 'batch-lid-1',
      user_id: DEMO_USER_ID,
      item_id: 'item-lidocaine',
      lot_number: 'LID-2026-A',
      expiration_date: formatOffsetDate(14),
      quantity: 10,
      created_at: now,
    },
    {
      id: 'batch-lid-2',
      user_id: DEMO_USER_ID,
      item_id: 'item-lidocaine',
      lot_number: 'LID-2026-B',
      expiration_date: formatOffsetDate(180),
      quantity: 18,
      created_at: now,
    },
    {
      id: 'batch-syr-1',
      user_id: DEMO_USER_ID,
      item_id: 'item-syringe',
      lot_number: 'SYR-9921',
      expiration_date: formatOffsetDate(240),
      quantity: 6,
      created_at: now,
    },
    {
      id: 'batch-glv-1',
      user_id: DEMO_USER_ID,
      item_id: 'item-gloves',
      lot_number: 'GLV-4410',
      expiration_date: formatOffsetDate(320),
      quantity: 34,
      created_at: now,
    },
    {
      id: 'batch-lab-1',
      user_id: DEMO_USER_ID,
      item_id: 'item-test-kit',
      lot_number: 'GLU-8801',
      expiration_date: formatOffsetDate(-5),
      quantity: 4,
      created_at: now,
    },
    {
      id: 'batch-lab-2',
      user_id: DEMO_USER_ID,
      item_id: 'item-test-kit',
      lot_number: 'GLU-8899',
      expiration_date: formatOffsetDate(120),
      quantity: 10,
      created_at: now,
    },
  ];

  const movements: StockMovement[] = [
    {
      id: 'mov-1',
      user_id: DEMO_USER_ID,
      item_id: 'item-lidocaine',
      batch_id: 'batch-lid-2',
      type: 'in',
      quantity: 20,
      unit_cost: 18.5,
      reason: 'Reposição mensal',
      notes: 'NF 45812',
      performed_at: isoOffsetDays(-3),
      created_at: isoOffsetDays(-3),
    },
    {
      id: 'mov-2',
      user_id: DEMO_USER_ID,
      item_id: 'item-syringe',
      batch_id: 'batch-syr-1',
      type: 'out',
      quantity: 4,
      unit_cost: 42.0,
      reason: 'Uso consultórios 1 e 2',
      notes: 'Procedimentos ambulatoriais',
      performed_at: isoOffsetDays(-2),
      created_at: isoOffsetDays(-2),
    },
    {
      id: 'mov-3',
      user_id: DEMO_USER_ID,
      item_id: 'item-gloves',
      batch_id: 'batch-glv-1',
      type: 'out',
      quantity: 6,
      unit_cost: 36.9,
      reason: 'Triagem e enfermagem',
      notes: '',
      performed_at: isoOffsetDays(-1),
      created_at: isoOffsetDays(-1),
    },
    {
      id: 'mov-4',
      user_id: DEMO_USER_ID,
      item_id: 'item-test-kit',
      batch_id: 'batch-lab-2',
      type: 'in',
      quantity: 10,
      unit_cost: 64.0,
      reason: 'Compra emergencial',
      notes: 'Lote validade estendida',
      performed_at: isoOffsetDays(-32),
      created_at: isoOffsetDays(-32),
    },
    {
      id: 'mov-5',
      user_id: DEMO_USER_ID,
      item_id: 'item-chlorhexidine',
      batch_id: null,
      type: 'out',
      quantity: 3,
      unit_cost: 29.5,
      reason: 'Esterilização semanal',
      notes: 'Estoque zerado — solicitar reposição',
      performed_at: isoOffsetDays(-4),
      created_at: isoOffsetDays(-4),
    },
  ];

  return { categories, items, batches, movements };
}

export function createDemoOperationsSeed(): {
  operations: Operation[];
  operationItems: OperationItem[];
  executions: OperationExecution[];
} {
  const now = new Date().toISOString();

  const operations: Operation[] = [
    {
      id: 'op-anesthesia',
      user_id: DEMO_USER_ID,
      name: 'Procedimento c/ Anestesia Local',
      description: 'Kit padrão para pequenos procedimentos ambulatoriais com anestesia local.',
      is_active: true,
      created_at: now,
    },
    {
      id: 'op-glycemia',
      user_id: DEMO_USER_ID,
      name: 'Triagem & Glicemia Capilar',
      description: 'Avaliação rápida de enfermagem com teste capilar e EPI.',
      is_active: true,
      created_at: now,
    },
    {
      id: 'op-dressing',
      user_id: DEMO_USER_ID,
      name: 'Curativo Pós-Operatório',
      description: 'Troca de curativo estéril com assepsia completa.',
      is_active: true,
      created_at: now,
    },
  ];

  const operationItems: OperationItem[] = [
    {
      id: 'oi-1',
      user_id: DEMO_USER_ID,
      operation_id: 'op-anesthesia',
      item_id: 'item-lidocaine',
      default_quantity: 1,
      created_at: now,
    },
    {
      id: 'oi-2',
      user_id: DEMO_USER_ID,
      operation_id: 'op-anesthesia',
      item_id: 'item-syringe',
      default_quantity: 1,
      created_at: now,
    },
    {
      id: 'oi-3',
      user_id: DEMO_USER_ID,
      operation_id: 'op-anesthesia',
      item_id: 'item-gloves',
      default_quantity: 1,
      created_at: now,
    },
    {
      id: 'oi-4',
      user_id: DEMO_USER_ID,
      operation_id: 'op-glycemia',
      item_id: 'item-test-kit',
      default_quantity: 1,
      created_at: now,
    },
    {
      id: 'oi-5',
      user_id: DEMO_USER_ID,
      operation_id: 'op-glycemia',
      item_id: 'item-gloves',
      default_quantity: 1,
      created_at: now,
    },
    {
      id: 'oi-6',
      user_id: DEMO_USER_ID,
      operation_id: 'op-dressing',
      item_id: 'item-chlorhexidine',
      default_quantity: 1,
      created_at: now,
    },
    {
      id: 'oi-7',
      user_id: DEMO_USER_ID,
      operation_id: 'op-dressing',
      item_id: 'item-gloves',
      default_quantity: 1,
      created_at: now,
    },
  ];

  const executions: OperationExecution[] = [
    {
      id: 'exec-1',
      user_id: DEMO_USER_ID,
      operation_id: 'op-anesthesia',
      operation_name: 'Procedimento c/ Anestesia Local',
      total_cost: 97.4,
      notes: 'Consultório 1',
      performed_at: isoOffsetDays(-2),
      created_at: isoOffsetDays(-2),
    },
    {
      id: 'exec-2',
      user_id: DEMO_USER_ID,
      operation_id: 'op-anesthesia',
      operation_name: 'Procedimento c/ Anestesia Local',
      total_cost: 97.4,
      notes: 'Consultório 2',
      performed_at: isoOffsetDays(-1),
      created_at: isoOffsetDays(-1),
    },
    {
      id: 'exec-3',
      user_id: DEMO_USER_ID,
      operation_id: 'op-glycemia',
      operation_name: 'Triagem & Glicemia Capilar',
      total_cost: 100.9,
      notes: 'Triagem manhã',
      performed_at: isoOffsetDays(-1),
      created_at: isoOffsetDays(-1),
    },
  ];

  return { operations, operationItems, executions };
}

function isoTodayAt(hour: number, minute: number, dayOffset = 0): string {
  const date = new Date();
  date.setDate(date.getDate() + dayOffset);
  date.setHours(hour, minute, 0, 0);
  return date.toISOString();
}

export function createDemoCareSeed(): {
  doctors: Doctor[];
  patients: Patient[];
  appointments: Appointment[];
} {
  const now = new Date().toISOString();

  const doctors: Doctor[] = [
    {
      id: 'doc-1',
      user_id: DEMO_USER_ID,
      name: 'Dra. Camila Duarte',
      specialty: 'Dermatologia Clínica',
      license_number: 'CRM-SP 184920',
      phone: '(11) 99123-4567',
      email: 'camila.duarte@clinica.com',
      is_active: true,
      created_at: now,
    },
    {
      id: 'doc-2',
      user_id: DEMO_USER_ID,
      name: 'Dr. Rafael Mendes',
      specialty: 'Clínica Médica',
      license_number: 'CRM-SP 162304',
      phone: '(11) 98444-2211',
      email: 'rafael.mendes@clinica.com',
      is_active: true,
      created_at: now,
    },
  ];

  const patients: Patient[] = [
    {
      id: 'pat-1',
      user_id: DEMO_USER_ID,
      name: 'Mariana Souza',
      phone: '(11) 97701-8899',
      email: 'mariana.souza@email.com',
      document_id: '392.410.888-12',
      birth_date: '1991-04-18',
      notes: 'Sem alergias conhecidas',
      is_active: true,
      created_at: now,
    },
    {
      id: 'pat-2',
      user_id: DEMO_USER_ID,
      name: 'Carlos Henrique Lima',
      phone: '(11) 96655-3322',
      email: 'carlos.lima@email.com',
      document_id: '248.119.500-04',
      birth_date: '1984-09-02',
      notes: 'Acompanhamento glicemia trimestral',
      is_active: true,
      created_at: now,
    },
    {
      id: 'pat-3',
      user_id: DEMO_USER_ID,
      name: 'Beatriz Oliveira',
      phone: '(11) 98812-7744',
      email: 'beatriz.o@email.com',
      document_id: '410.992.301-88',
      birth_date: '1996-11-25',
      notes: 'Retorno pós-procedimento',
      is_active: true,
      created_at: now,
    },
  ];

  const appointments: Appointment[] = [
    {
      id: 'appt-1',
      user_id: DEMO_USER_ID,
      patient_id: 'pat-1',
      doctor_id: 'doc-1',
      operation_id: 'op-anesthesia',
      scheduled_at: isoTodayAt(9, 30),
      duration_minutes: 45,
      status: 'in_progress',
      notes: 'Pequeno procedimento ambulatorial',
      created_at: now,
    },
    {
      id: 'appt-2',
      user_id: DEMO_USER_ID,
      patient_id: 'pat-2',
      doctor_id: 'doc-2',
      operation_id: 'op-glycemia',
      scheduled_at: isoTodayAt(11, 0),
      duration_minutes: 30,
      status: 'scheduled',
      notes: 'Triagem e avaliação de rotina',
      created_at: now,
    },
    {
      id: 'appt-3',
      user_id: DEMO_USER_ID,
      patient_id: 'pat-3',
      doctor_id: 'doc-1',
      operation_id: null,
      scheduled_at: isoTodayAt(14, 30),
      duration_minutes: 30,
      status: 'scheduled',
      notes: 'Consulta de retorno',
      created_at: now,
    },
    {
      id: 'appt-4',
      user_id: DEMO_USER_ID,
      patient_id: 'pat-1',
      doctor_id: 'doc-1',
      operation_id: 'op-dressing',
      scheduled_at: isoTodayAt(10, 0, 1),
      duration_minutes: 30,
      status: 'scheduled',
      notes: 'Troca de curativo programada',
      created_at: now,
    },
    {
      id: 'appt-5',
      user_id: DEMO_USER_ID,
      patient_id: 'pat-2',
      doctor_id: 'doc-2',
      operation_id: 'op-glycemia',
      scheduled_at: isoTodayAt(15, 0, 2),
      duration_minutes: 30,
      status: 'scheduled',
      notes: 'Revisão laboratorial semanal',
      created_at: now,
    },
  ];

  return { doctors, patients, appointments };
}
