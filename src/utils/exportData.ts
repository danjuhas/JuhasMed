import Papa from 'papaparse';
import { jsPDF } from 'jspdf';
import type {
  Category,
  InventoryItem,
  StockMovement,
  SupportedCurrency,
  SupportedLanguage,
} from '../types';
import { formatCurrency, formatShortDate } from './format';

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

export function exportMovementsToPDF(
  movements: StockMovement[],
  items: InventoryItem[],
  language: SupportedLanguage = 'pt',
  currency: SupportedCurrency = 'BRL',
  filename = 'juhasmed-movements-report.pdf'
): void {
  const itemMap = new Map(items.map((item) => [item.id, item]));
  const doc = new jsPDF();

  doc.setFontSize(16);
  doc.text('JuhasMed - Inventory Movements Report', 14, 20);
  doc.setFontSize(10);
  doc.text(
    `Generated: ${formatShortDate(new Date().toISOString(), language)} (${currency})`,
    14,
    28
  );

  let y = 40;
  doc.setFontSize(9);
  doc.text('Date | Item | Type | Qty | Value', 14, y);
  y += 6;

  for (const movement of movements.slice(0, 45)) {
    const item = itemMap.get(movement.item_id);
    const line = [
      formatShortDate(movement.performed_at, language),
      item?.name ?? movement.item_id,
      movement.type.toUpperCase(),
      `${movement.quantity} ${item?.unit ?? ''}`.trim(),
      formatCurrency(movement.quantity * movement.unit_cost, language, currency),
    ].join('  |  ');

    doc.text(line.slice(0, 95), 14, y);
    y += 6;
    if (y > 280) {
      doc.addPage();
      y = 20;
    }
  }

  doc.save(filename);
}
