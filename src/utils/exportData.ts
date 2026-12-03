import Papa from 'papaparse';
import { jsPDF } from 'jspdf';
import type {
  Category,
  InventoryItem,
  MovementType,
  OperationExecution,
  StockMovement,
  SupportedCurrency,
  SupportedLanguage,
} from '../types';
import { formatQuantity, formatShortDate } from './format';
import { calculateOperationStats } from './operationCalculations';

export function exportInventoryToCSV(
  items: InventoryItem[],
  categories: Category[],
  currency: SupportedCurrency = 'BRL',
  filename = 'juhasmed-inventory.csv'
): void {
  const categoryMap = new Map(categories.map((c) => [c.id, c.name]));
  const rows = items.map((item) => ({
    SKU: item.sku,
    Name: item.name,
    Category: item.category_id ? (categoryMap.get(item.category_id) ?? '') : '',
    Unit: item.unit,
    CurrentStock: item.current_stock,
    MinStock: item.min_stock,
    Currency: currency,
    UnitCost: item.unit_cost,
    TotalValue: Number((item.current_stock * item.unit_cost).toFixed(2)),
    StorageLocation: item.storage_location,
    Supplier: item.supplier,
  }));

  const csv = Papa.unparse(rows);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

interface PdfLabels {
  subtitle: string;
  reportTitle: string;
  generated: string;
  kpiMovements: string;
  kpiInflows: string;
  kpiOutflows: string;
  kpiStockValue: string;
  sectionMovements: string;
  sectionOperations: string;
  colDate: string;
  colItem: string;
  colType: string;
  colQty: string;
  colValue: string;
  colOperation: string;
  colRuns: string;
  colAvgCost: string;
  colTotalCost: string;
  emptyMovements: string;
  pageOf: (page: number, total: number) => string;
  types: Record<MovementType, string>;
}

const PDF_LABELS: Record<SupportedLanguage, PdfLabels> = {
  pt: {
    subtitle: 'Gestão Clínica Integrada',
    reportTitle: 'Relatório Gerencial de Estoque & Operações',
    generated: 'Emitido em',
    kpiMovements: 'Movimentações',
    kpiInflows: 'Total Entradas',
    kpiOutflows: 'Total Saídas',
    kpiStockValue: 'Valor em Estoque',
    sectionMovements: 'Histórico de Movimentações',
    sectionOperations: 'Ranking de Operações & Custos',
    colDate: 'Data',
    colItem: 'Item',
    colType: 'Tipo',
    colQty: 'Qtd.',
    colValue: 'Valor',
    colOperation: 'Operação',
    colRuns: 'Execuções',
    colAvgCost: 'Custo Médio',
    colTotalCost: 'Custo Total',
    emptyMovements: 'Nenhuma movimentação registrada.',
    pageOf: (p, total) => `Página ${p} de ${total}`,
    types: {
      in: 'Entrada',
      out: 'Saída',
      adjustment: 'Ajuste',
      expired: 'Validade',
    },
  },
  en: {
    subtitle: 'Integrated Clinic Management',
    reportTitle: 'Inventory & Operations Management Report',
    generated: 'Generated on',
    kpiMovements: 'Movements',
    kpiInflows: 'Total Entries',
    kpiOutflows: 'Total Exits',
    kpiStockValue: 'Stock Value',
    sectionMovements: 'Stock Movements History',
    sectionOperations: 'Operations Ranking & Cost',
    colDate: 'Date',
    colItem: 'Item',
    colType: 'Type',
    colQty: 'Qty',
    colValue: 'Value',
    colOperation: 'Operation',
    colRuns: 'Executions',
    colAvgCost: 'Avg. Cost',
    colTotalCost: 'Total Cost',
    emptyMovements: 'No stock movements recorded.',
    pageOf: (p, total) => `Page ${p} of ${total}`,
    types: {
      in: 'Stock In',
      out: 'Stock Out',
      adjustment: 'Adjustment',
      expired: 'Expired',
    },
  },
  es: {
    subtitle: 'Gestión Clínica Integral',
    reportTitle: 'Informe Gerencial de Inventario y Operaciones',
    generated: 'Emitido el',
    kpiMovements: 'Movimientos',
    kpiInflows: 'Total Entradas',
    kpiOutflows: 'Total Salidas',
    kpiStockValue: 'Valor en Stock',
    sectionMovements: 'Historial de Movimientos',
    sectionOperations: 'Ranking de Operaciones y Costos',
    colDate: 'Fecha',
    colItem: 'Insumo',
    colType: 'Tipo',
    colQty: 'Cant.',
    colValue: 'Valor',
    colOperation: 'Operación',
    colRuns: 'Ejecuciones',
    colAvgCost: 'Costo Prom.',
    colTotalCost: 'Costo Total',
    emptyMovements: 'No hay movimientos registrados.',
    pageOf: (p, total) => `Página ${p} de ${total}`,
    types: {
      in: 'Entrada',
      out: 'Salida',
      adjustment: 'Ajuste',
      expired: 'Vencido',
    },
  },
};

async function loadLogoDataUrl(): Promise<string | null> {
  if (typeof window === 'undefined' || typeof fetch !== 'function') return null;
  try {
    const response = await fetch('/icon-192.png');
    if (!response.ok) return null;
    const blob = await response.blob();
    return await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () =>
        resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

const PDF_LOCALE_MAP: Record<SupportedLanguage, string> = {
  pt: 'pt-BR',
  en: 'en-US',
  es: 'es-ES',
};

/**
 * Formats currency values for jsPDF using ISO codes (BRL/USD/EUR) and plain ASCII spaces
 * to avoid Helvetica WinAnsi glyph-width collisions on symbols like '€' or NBSPs.
 */
function formatPdfCurrency(
  value: number,
  language: SupportedLanguage,
  currency: SupportedCurrency
): string {
  const locale = PDF_LOCALE_MAP[language] ?? 'pt-BR';
  const formattedNumber = new Intl.NumberFormat(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
    .format(value)
    .replace(/[\u00A0\u202F]/g, ' ');
  return `${currency} ${formattedNumber}`;
}

function truncateText(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  return `${text.slice(0, maxChars - 1)}…`;
}

export async function exportMovementsToPDF(
  movements: StockMovement[],
  items: InventoryItem[],
  language: SupportedLanguage = 'pt',
  currency: SupportedCurrency = 'BRL',
  executions: OperationExecution[] = [],
  filename = 'juhasmed-report.pdf'
): Promise<void> {
  const labels = PDF_LABELS[language] ?? PDF_LABELS.pt;
  const itemMap = new Map(items.map((item) => [item.id, item]));
  const logoDataUrl = await loadLogoDataUrl();

  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 14;
  const contentWidth = pageWidth - marginX * 2;

  // ============================================================================
  // 1. BRANDED DARK SLATE HEADER BANNER
  // ============================================================================
  doc.setFillColor(15, 23, 42); // slate-900
  doc.rect(0, 0, pageWidth, 34, 'F');

  // Teal accent bar at bottom of header
  doc.setFillColor(20, 184, 166); // teal-500
  doc.rect(0, 34, pageWidth, 1.5, 'F');

  let titleStartX = marginX;
  if (logoDataUrl) {
    doc.addImage(logoDataUrl, 'PNG', marginX, 7, 19, 19);
    titleStartX = marginX + 23;
  }

  doc.setTextColor(248, 250, 252); // slate-50
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('JuhasMed', titleStartX, 15);

  doc.setTextColor(45, 212, 191); // teal-400
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(labels.subtitle, titleStartX, 20.5);

  doc.setTextColor(203, 213, 225); // slate-300
  doc.setFontSize(8.5);
  doc.text(labels.reportTitle, titleStartX, 26.5);

  // Right-aligned emission metadata
  doc.setTextColor(148, 163, 184); // slate-400
  doc.setFontSize(8);
  const generatedText = `${labels.generated}: ${formatShortDate(new Date().toISOString(), language)}`;
  doc.text(generatedText, pageWidth - marginX, 15, { align: 'right' });
  doc.setTextColor(226, 232, 240);
  doc.setFont('helvetica', 'bold');
  doc.text(currency, pageWidth - marginX, 20.5, { align: 'right' });

  // ============================================================================
  // 2. EXECUTIVE KPI SUMMARY STRIP
  // ============================================================================
  const totalInflowValue = movements
    .filter((m) => m.type === 'in')
    .reduce((sum, m) => sum + m.quantity * m.unit_cost, 0);
  const totalOutflowValue = movements
    .filter((m) => m.type === 'out' || m.type === 'expired')
    .reduce((sum, m) => sum + m.quantity * m.unit_cost, 0);
  const totalStockValue = items
    .filter((i) => i.is_active)
    .reduce((sum, i) => sum + i.current_stock * i.unit_cost, 0);

  const kpis: Array<{ label: string; value: string; accent: [number, number, number] }> = [
    { label: labels.kpiMovements, value: String(movements.length), accent: [56, 189, 248] },
    {
      label: labels.kpiInflows,
      value: formatPdfCurrency(totalInflowValue, language, currency),
      accent: [16, 185, 129],
    },
    {
      label: labels.kpiOutflows,
      value: formatPdfCurrency(totalOutflowValue, language, currency),
      accent: [244, 63, 94],
    },
    {
      label: labels.kpiStockValue,
      value: formatPdfCurrency(totalStockValue, language, currency),
      accent: [168, 85, 247],
    },
  ];

  const kpiGap = 3.5;
  const kpiWidth = (contentWidth - kpiGap * 3) / 4;
  let y = 42;

  kpis.forEach((kpi, index) => {
    const x = marginX + index * (kpiWidth + kpiGap);
    doc.setFillColor(248, 250, 252); // slate-50
    doc.setDrawColor(226, 232, 240); // slate-200
    doc.roundedRect(x, y, kpiWidth, 18, 2, 2, 'FD');

    doc.setFillColor(kpi.accent[0], kpi.accent[1], kpi.accent[2]);
    doc.rect(x + 0.5, y + 0.5, kpiWidth - 1, 1.4, 'F');

    doc.setTextColor(100, 116, 139); // slate-500
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.text(kpi.label, x + 3, y + 7.5);

    doc.setTextColor(15, 23, 42); // slate-900
    doc.setFont('helvetica', 'bold');
    const valueFontSize = kpi.value.length > 16 ? 8 : kpi.value.length > 13 ? 9 : 10;
    doc.setFontSize(valueFontSize);
    doc.text(kpi.value, x + 3, y + 14.2);
  });

  y += 26;

  // ============================================================================
  // 3. MOVEMENTS ZEBRA-STRIPED TABLE
  // ============================================================================
  const colDateX = marginX + 3;
  const colItemX = marginX + 33;
  const colTypeX = marginX + 114;
  const colQtyRightX = marginX + 150;
  const colValueRightX = pageWidth - marginX - 3;

  const drawMovementsHeader = (startY: number): number => {
    doc.setFillColor(30, 41, 59); // slate-800
    doc.roundedRect(marginX, startY, contentWidth, 8, 1.5, 1.5, 'F');

    doc.setTextColor(248, 250, 252);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.text(labels.colDate, colDateX, startY + 5.3);
    doc.text(labels.colItem, colItemX, startY + 5.3);
    doc.text(labels.colType, colTypeX, startY + 5.3);
    doc.text(labels.colQty, colQtyRightX, startY + 5.3, { align: 'right' });
    doc.text(labels.colValue, colValueRightX, startY + 5.3, { align: 'right' });
    return startY + 8.5;
  };

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(labels.sectionMovements, marginX, y);
  y += 3.5;

  y = drawMovementsHeader(y);

  if (movements.length === 0) {
    doc.setFillColor(248, 250, 252);
    doc.rect(marginX, y, contentWidth, 12, 'F');
    doc.setTextColor(100, 116, 139);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text(labels.emptyMovements, pageWidth / 2, y + 7.5, { align: 'center' });
    y += 16;
  } else {
    movements.forEach((movement, idx) => {
      if (y > pageHeight - 24) {
        doc.addPage();
        y = 18;
        y = drawMovementsHeader(y);
      }

      if (idx % 2 === 1) {
        doc.setFillColor(248, 250, 252);
        doc.rect(marginX, y, contentWidth, 7.5, 'F');
      }

      const item = itemMap.get(movement.item_id);
      const itemName = truncateText(item?.name ?? movement.item_id, 42);
      const qtyText = `${formatQuantity(movement.quantity, language)} ${item?.unit ?? ''}`.trim();
      const valText = formatPdfCurrency(movement.quantity * movement.unit_cost, language, currency);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(71, 85, 105); // slate-600
      doc.text(formatShortDate(movement.performed_at, language), colDateX, y + 5);

      doc.setTextColor(15, 23, 42); // slate-900
      doc.text(itemName, colItemX, y + 5);

      // Semantic color for type
      doc.setFont('helvetica', 'bold');
      if (movement.type === 'in') {
        doc.setTextColor(5, 150, 105); // emerald-600
      } else if (movement.type === 'out' || movement.type === 'expired') {
        doc.setTextColor(225, 29, 72); // rose-600
      } else {
        doc.setTextColor(2, 132, 199); // sky-600
      }
      doc.text(labels.types[movement.type], colTypeX, y + 5);

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(30, 41, 59);
      doc.text(qtyText, colQtyRightX, y + 5, { align: 'right' });

      doc.setFont('helvetica', 'bold');
      doc.text(valText, colValueRightX, y + 5, { align: 'right' });

      doc.setDrawColor(241, 245, 249);
      doc.line(marginX, y + 7.5, pageWidth - marginX, y + 7.5);
      y += 7.5;
    });
  }

  // ============================================================================
  // 4. OPERATIONS RANKING & COST SECTION (IF EXECUTIONS EXIST)
  // ============================================================================
  const operationRanking = calculateOperationStats(executions);
  if (operationRanking.length > 0) {
    y += 10;
    if (y > pageHeight - 40) {
      doc.addPage();
      y = 18;
    }

    const opNameX = marginX + 3;
    const opRunsRightX = marginX + 118;
    const opAvgRightX = marginX + 152;
    const opTotalRightX = pageWidth - marginX - 3;

    const drawOperationsHeader = (startY: number): number => {
      doc.setFillColor(30, 41, 59);
      doc.roundedRect(marginX, startY, contentWidth, 8, 1.5, 1.5, 'F');
      doc.setTextColor(248, 250, 252);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.text(labels.colOperation, opNameX, startY + 5.3);
      doc.text(labels.colRuns, opRunsRightX, startY + 5.3, { align: 'right' });
      doc.text(labels.colAvgCost, opAvgRightX, startY + 5.3, { align: 'right' });
      doc.text(labels.colTotalCost, opTotalRightX, startY + 5.3, { align: 'right' });
      return startY + 8.5;
    };

    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text(labels.sectionOperations, marginX, y);
    y += 3.5;

    y = drawOperationsHeader(y);

    operationRanking.forEach((op, idx) => {
      if (y > pageHeight - 24) {
        doc.addPage();
        y = 18;
        y = drawOperationsHeader(y);
      }

      if (idx % 2 === 1) {
        doc.setFillColor(248, 250, 252);
        doc.rect(marginX, y, contentWidth, 7.5, 'F');
      }

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(15, 23, 42);
      doc.text(truncateText(op.operationName, 54), opNameX, y + 5);

      doc.setFont('helvetica', 'bold');
      doc.setTextColor(126, 34, 206); // purple-700
      doc.text(String(op.executionCount), opRunsRightX, y + 5, { align: 'right' });

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(71, 85, 105);
      doc.text(formatPdfCurrency(op.averageCost, language, currency), opAvgRightX, y + 5, {
        align: 'right',
      });

      doc.setFont('helvetica', 'bold');
      doc.setTextColor(15, 23, 42);
      doc.text(formatPdfCurrency(op.totalCost, language, currency), opTotalRightX, y + 5, {
        align: 'right',
      });

      doc.setDrawColor(241, 245, 249);
      doc.line(marginX, y + 7.5, pageWidth - marginX, y + 7.5);
      y += 7.5;
    });
  }

  // ============================================================================
  // 5. PAGE FOOTERS
  // ============================================================================
  const totalPages = doc.getNumberOfPages();
  for (let page = 1; page <= totalPages; page += 1) {
    doc.setPage(page);
    doc.setDrawColor(226, 232, 240);
    doc.line(marginX, pageHeight - 13, pageWidth - marginX, pageHeight - 13);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(`JuhasMed • ${labels.subtitle}`, marginX, pageHeight - 8);
    doc.text(labels.pageOf(page, totalPages), pageWidth - marginX, pageHeight - 8, {
      align: 'right',
    });
  }

  doc.save(filename);
}
