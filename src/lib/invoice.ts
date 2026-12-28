import { jsPDF } from "jspdf";
import type { Order } from "./api";

export function buildInvoice(order: Order) {
  const doc = new jsPDF();

  doc.setFillColor(4, 120, 87);
  doc.rect(0, 0, 210, 32, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(20);
  doc.text("KrishiHaat", 16, 16);
  doc.setFontSize(10);
  doc.text("Farm-to-Home Harvest Pre-Order Invoice", 16, 24);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(11);
  doc.text(`Transaction ID: ${order.tranId}`, 16, 46);
  doc.text(`Order Date: ${new Date(order.createdAt).toLocaleDateString("en-GB")}`, 16, 53);
  doc.text(`Payment Status: ${order.paymentStatus.toUpperCase()}`, 140, 46);
  doc.text(`Order Status: ${order.status.toUpperCase()}`, 140, 53);

  doc.setDrawColor(226, 232, 240);
  doc.line(16, 60, 194, 60);

  doc.setFontSize(12);
  doc.text("Buyer & Delivery", 16, 70);
  doc.setFontSize(10);
  doc.text(`Name: ${order.buyerName}`, 16, 78);
  doc.text(`Email: ${order.buyerEmail}`, 16, 84);
  doc.text(`Phone: ${order.buyerPhone}`, 16, 90);
  doc.text(`Address: ${order.deliveryAddress}, ${order.deliveryDistrict}`, 16, 96);

  doc.setFontSize(12);
  doc.text("Harvest Details", 16, 112);
  doc.setFontSize(10);
  doc.text(`Batch: ${order.batchTitle}`, 16, 120);
  doc.text(`Crop: ${order.cropName}`, 16, 126);
  doc.text(`Farm: ${order.farmName}`, 16, 132);
  doc.text(`Harvest Date: ${new Date(order.harvestDate).toLocaleDateString("en-GB")}`, 16, 138);

  doc.line(16, 146, 194, 146);

  doc.text(`Quantity: ${order.quantityKg} kg × BDT ${order.pricePerKg}/kg`, 16, 156);
  doc.text(`BDT ${order.quantityKg * order.pricePerKg}`, 165, 156);
  doc.text("Delivery Charge:", 16, 164);
  doc.text(`BDT ${order.deliveryCharge}`, 165, 164);

  doc.line(16, 170, 194, 170);
  doc.setFontSize(13);
  doc.text("Total Paid:", 16, 180);
  doc.text(`BDT ${order.totalAmount}`, 165, 180);

  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text("Thank you for supporting verified Bangladeshi farmer groups directly on KrishiHaat.", 16, 200);

  return doc;
}

export function downloadOrderInvoice(order: Order) {
  buildInvoice(order).save(`KrishiHaat-Invoice-${order.tranId}.pdf`);
}

export interface MonthlySalesRow {
  _id: string;
  sales: number;
  orders: number;
  kg: number;
  refunds: number;
}

export interface SalesReportInput {
  role: "operator" | "admin";
  title?: string;
  months: MonthlySalesRow[];
  revenueByCategory?: Array<{ category: string; revenue: number }>;
}

const fmtBdt = (n: number) =>
  `BDT ${Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;

export function buildSalesReport({ role, title, months, revenueByCategory }: SalesReportInput) {
  const doc = new jsPDF();
  const isAdmin = role === "admin";
  const generatedAt = new Date().toLocaleString("en-GB", { timeZone: "Asia/Dhaka" });

  // Branded header
  doc.setFillColor(4, 120, 87);
  doc.rect(0, 0, 210, 34, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(20);
  doc.text("KrishiHaat", 16, 15);
  doc.setFontSize(11);
  doc.text(isAdmin ? "Platform Sales Report" : "Farm Sales Report", 16, 23);
  doc.setFontSize(8.5);
  doc.text(`Generated: ${generatedAt} (BST)`, 136, 23);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(11);
  doc.text(title || (isAdmin ? "All Verified Bangladeshi Farms" : "Operator Harvest Summary"), 16, 46);
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text("Covers the latest 12 active months by order date in Dhaka. Sales include delivery and exclude pending refunds.", 16, 52);

  // Totals
  const totalOrders = months.reduce((sum, m) => sum + (m.orders || 0), 0);
  const totalKg = months.reduce((sum, m) => sum + (m.kg || 0), 0);
  const totalSales = months.reduce((sum, m) => sum + (m.sales || 0), 0);
  const totalRefunds = months.reduce((sum, m) => sum + (m.refunds || 0), 0);
  const avgOrder = totalOrders ? totalSales / totalOrders : 0;

  // Summary boxes
  const boxes = [
    { label: "Paid Orders", value: String(totalOrders) },
    { label: "Kg Sold", value: `${totalKg} kg` },
    { label: "Total Sales", value: fmtBdt(totalSales) },
    { label: "Avg Order", value: fmtBdt(avgOrder) },
    { label: "Pending Refunds", value: fmtBdt(totalRefunds) },
  ];

  let bx = 16;
  const bw = 34;
  boxes.forEach((box) => {
    doc.setFillColor(240, 253, 244);
    doc.setDrawColor(167, 243, 208);
    doc.roundedRect(bx, 58, bw, 18, 2, 2, "FD");
    doc.setTextColor(100, 116, 139);
    doc.setFontSize(7.5);
    doc.text(box.label.toUpperCase(), bx + 2.5, 64.5);
    doc.setTextColor(6, 78, 59);
    doc.setFontSize(9);
    doc.text(box.value, bx + 2.5, 72);
    bx += bw + 2.5;
  });

  // Monthly table
  let y = 90;
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(12);
  doc.text("Monthly Sales Breakdown", 16, y);
  y += 7;

  doc.setFillColor(241, 245, 249);
  doc.rect(16, y - 4.5, 178, 7.5, "F");
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  doc.text("Month", 18, y);
  doc.text("Orders", 54, y);
  doc.text("Kg Sold", 76, y);
  doc.text("Sales", 102, y);
  doc.text("Avg Order", 134, y);
  doc.text("Refunds Pending", 164, y);
  y += 7;

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(8.5);
  if (months.length === 0) {
    doc.text("No validated sales recorded yet.", 18, y);
    y += 8;
  } else {
    months.forEach((m) => {
      if (y > 270) {
        doc.addPage();
        y = 20;
      }
      const mAvg = m.orders ? m.sales / m.orders : 0;
      doc.text(m._id, 18, y);
      doc.text(String(m.orders), 54, y);
      doc.text(`${m.kg} kg`, 76, y);
      doc.text(fmtBdt(m.sales), 102, y);
      doc.text(m.orders ? fmtBdt(mAvg) : "-", 134, y);
      doc.text(fmtBdt(m.refunds), 164, y);
      doc.setDrawColor(226, 232, 240);
      doc.line(16, y + 2.5, 194, y + 2.5);
      y += 7;
    });
  }

  // Optional category breakdown (Admin)
  if (revenueByCategory && revenueByCategory.length > 0) {
    y += 6;
    if (y > 250) {
      doc.addPage();
      y = 20;
    }
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text("Revenue by Crop Category", 16, y);
    y += 7;
    doc.setFillColor(241, 245, 249);
    doc.rect(16, y - 4.5, 178, 7.5, "F");
    doc.setFontSize(8.5);
    doc.setTextColor(51, 65, 85);
    doc.text("Category", 18, y);
    doc.text("Revenue", 134, y);
    y += 7;
    doc.setTextColor(15, 23, 42);
    revenueByCategory.forEach((row) => {
      if (y > 275) {
        doc.addPage();
        y = 20;
      }
      doc.text(row.category, 18, y);
      doc.text(fmtBdt(row.revenue), 134, y);
      doc.setDrawColor(226, 232, 240);
      doc.line(16, y + 2.5, 194, y + 2.5);
      y += 7;
    });
  }

  // Footer
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  const pageCount = doc.getNumberOfPages();
  for (let p = 1; p <= pageCount; p += 1) {
    doc.setPage(p);
    doc.text(
      `KrishiHaat — Verified Farm-to-Home Harvest Pre-Order Platform  |  Page ${p} of ${pageCount}`,
      16,
      288
    );
  }

  return doc;
}

export function downloadSalesReport(input: SalesReportInput) {
  const dateStamp = new Date().toISOString().slice(0, 10);
  buildSalesReport(input).save(`KrishiHaat-Sales-Report-${input.role}-${dateStamp}.pdf`);
}
