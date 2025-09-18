import jsPDF from 'jspdf';
import 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';
import { type MaintenanceTask, type Report, type CarwashCode } from '@shared/schema';
import { format } from 'date-fns';

// Extend jsPDF type to include autoTable
declare module 'jspdf' {
  interface jsPDF {
    autoTable: (options: any) => jsPDF;
  }
}

/**
 * Export utility functions for generating PDF and Excel reports
 * Designed to be mobile-friendly and work across all devices
 */

export class ExportService {
  private static formatDate(date: string | Date | null): string {
    if (!date) return 'Not completed';
    return format(typeof date === 'string' ? new Date(date) : date, 'MMM dd, yyyy HH:mm');
  }

  private static formatCurrency(amount: number | null | undefined): string {
    return amount ? `$${amount.toFixed(2)}` : 'N/A';
  }

  /**
   * Export maintenance tasks to PDF
   */
  static exportMaintenancePDF(tasks: MaintenanceTask[], fileName = 'maintenance-tasks') {
    const doc = new jsPDF();
    const now = format(new Date(), 'MMMM dd, yyyy');
    
    // Header
    doc.setFontSize(16);
    doc.text('Elite Auto Spa - Maintenance Tasks Report', 20, 20);
    doc.setFontSize(12);
    doc.text(`Generated: ${now}`, 20, 30);
    
    // Prepare data
    const tableData = tasks.map(task => [
      task.name,
      task.frequency.charAt(0).toUpperCase() + task.frequency.slice(1),
      task.completedAt ? 'Completed' : 'Pending',
      this.formatDate(task.completedAt),
      task.completedBy || 'N/A',
      task.notes || 'No notes'
    ]);
    
    // Add table
    doc.autoTable({
      startY: 40,
      head: [['Task Name', 'Frequency', 'Status', 'Completed At', 'Completed By', 'Notes']],
      body: tableData,
      theme: 'striped',
      headStyles: { fillColor: [54, 162, 235] },
      styles: { fontSize: 8, cellPadding: 3 },
      columnStyles: {
        0: { cellWidth: 40 }, // Task Name
        1: { cellWidth: 20 }, // Frequency  
        2: { cellWidth: 20 }, // Status
        3: { cellWidth: 35 }, // Completed At
        4: { cellWidth: 25 }, // Completed By
        5: { cellWidth: 40 }  // Notes
      }
    });
    
    // Add summary
    const completed = tasks.filter(t => t.completedAt).length;
    const totalTasks = tasks.length;
    const completionRate = totalTasks > 0 ? ((completed / totalTasks) * 100).toFixed(1) : '0';
    
    const finalY = (doc as any).lastAutoTable.finalY + 20;
    doc.text(`Summary: ${completed}/${totalTasks} tasks completed (${completionRate}%)`, 20, finalY);
    
    doc.save(`${fileName}-${format(new Date(), 'yyyy-MM-dd')}.pdf`);
  }

  /**
   * Export maintenance tasks to Excel
   */
  static exportMaintenanceExcel(tasks: MaintenanceTask[], fileName = 'maintenance-tasks') {
    const data = tasks.map(task => ({
      'Task Name': task.name,
      'Frequency': task.frequency.charAt(0).toUpperCase() + task.frequency.slice(1),
      'Category': task.category,
      'Status': task.completedAt ? 'Completed' : 'Pending',
      'Weather Dependency': task.weatherDependency.replace('_', ' '),
      'Completed At': this.formatDate(task.completedAt),
      'Completed By': task.completedBy || 'N/A',
      'Notes': task.notes || 'No notes',
      'Order': task.order
    }));
    
    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Maintenance Tasks');
    
    // Auto-size columns
    const colWidths = [
      { wch: 25 }, // Task Name
      { wch: 12 }, // Frequency
      { wch: 12 }, // Category
      { wch: 12 }, // Status
      { wch: 18 }, // Weather Dependency
      { wch: 20 }, // Completed At
      { wch: 15 }, // Completed By
      { wch: 30 }, // Notes
      { wch: 8 }   // Order
    ];
    worksheet['!cols'] = colWidths;
    
    XLSX.writeFile(workbook, `${fileName}-${format(new Date(), 'yyyy-MM-dd')}.xlsx`);
  }

  /**
   * Export reports to PDF
   */
  static exportReportsPDF(reports: Report[], fileName = 'reports') {
    const doc = new jsPDF();
    const now = format(new Date(), 'MMMM dd, yyyy');
    
    // Header
    doc.setFontSize(16);
    doc.text('Elite Auto Spa - Reports Summary', 20, 20);
    doc.setFontSize(12);
    doc.text(`Generated: ${now}`, 20, 30);
    
    // Group reports by type
    const rewashReports = reports.filter(r => r.type === 'rewash');
    const repairReports = reports.filter(r => r.type === 'repairs');
    const serviceReports = reports.filter(r => r.type === 'self-serve');
    
    let currentY = 45;
    
    // Rewash Reports Section
    if (rewashReports.length > 0) {
      doc.setFontSize(14);
      doc.text('Rewash Reports', 20, currentY);
      currentY += 10;
      
      const rewashData = rewashReports.map(report => {
        const content = report.content as any;
        return [
          format(new Date(report.dateTime), 'MMM dd, yyyy'),
          content.carwashType || 'N/A',
          content.problemType || 'N/A',
          content.problemDescription || 'No description',
          content.reportedBy || 'N/A'
        ];
      });
      
      doc.autoTable({
        startY: currentY,
        head: [['Date', 'Carwash Type', 'Problem Type', 'Description', 'Reported By']],
        body: rewashData,
        theme: 'striped',
        headStyles: { fillColor: [255, 99, 132] },
        styles: { fontSize: 8, cellPadding: 2 }
      });
      
      currentY = (doc as any).lastAutoTable.finalY + 15;
    }
    
    // Repair Reports Section
    if (repairReports.length > 0) {
      if (currentY > 250) {
        doc.addPage();
        currentY = 20;
      }
      
      doc.setFontSize(14);
      doc.text('Repair Reports', 20, currentY);
      currentY += 10;
      
      const repairData = repairReports.map(report => {
        const content = report.content as any;
        return [
          format(new Date(report.dateTime), 'MMM dd, yyyy'),
          content.itemType || 'N/A',
          content.priority || 'N/A',
          content.status || 'N/A',
          this.formatCurrency(content.estimatedCost),
          content.reportedBy || 'N/A'
        ];
      });
      
      doc.autoTable({
        startY: currentY,
        head: [['Date', 'Item Type', 'Priority', 'Status', 'Est. Cost', 'Reported By']],
        body: repairData,
        theme: 'striped',
        headStyles: { fillColor: [255, 159, 64] },
        styles: { fontSize: 8, cellPadding: 2 }
      });
    }
    
    doc.save(`${fileName}-${format(new Date(), 'yyyy-MM-dd')}.pdf`);
  }

  /**
   * Export reports to Excel with multiple sheets
   */
  static exportReportsExcel(reports: Report[], fileName = 'reports') {
    const workbook = XLSX.utils.book_new();
    
    // All Reports Sheet
    const allReportsData = reports.map(report => {
      const content = report.content as any;
      return {
        'Date': format(new Date(report.dateTime), 'yyyy-MM-dd'),
        'Time': format(new Date(report.dateTime), 'HH:mm'),
        'Type': report.type.charAt(0).toUpperCase() + report.type.slice(1),
        'Reported By': content.reportedBy || 'N/A',
        'Description': content.problemDescription || content.description || 'N/A',
        'Priority': content.priority || 'N/A',
        'Status': content.status || 'N/A',
        'Item Type': content.itemType || content.carwashType || 'N/A',
        'Estimated Cost': content.estimatedCost || 'N/A',
        'Money Lost': content.moneyLost ? 'Yes' : 'No',
        'Shutdown Required': content.shutdown ? 'Yes' : 'No'
      };
    });
    
    const allReportsSheet = XLSX.utils.json_to_sheet(allReportsData);
    XLSX.utils.book_append_sheet(workbook, allReportsSheet, 'All Reports');
    
    // Rewash Reports Sheet
    const rewashReports = reports.filter(r => r.type === 'rewash');
    if (rewashReports.length > 0) {
      const rewashData = rewashReports.map(report => {
        const content = report.content as any;
        return {
          'Date': format(new Date(report.dateTime), 'yyyy-MM-dd'),
          'Time': format(new Date(report.dateTime), 'HH:mm'),
          'Carwash Type': content.carwashType || 'N/A',
          'Problem Type': content.problemType || 'N/A',
          'Problem Description': content.problemDescription || 'N/A',
          'Carwash Purchased': content.carwashPurchased || 'N/A',
          'Purchase Date': content.purchaseDate || 'N/A',
          'Carwash Code': content.carwashCode || 'N/A',
          'Reported By': content.reportedBy || 'N/A'
        };
      });
      
      const rewashSheet = XLSX.utils.json_to_sheet(rewashData);
      XLSX.utils.book_append_sheet(workbook, rewashSheet, 'Rewash Reports');
    }
    
    XLSX.writeFile(workbook, `${fileName}-${format(new Date(), 'yyyy-MM-dd')}.xlsx`);
  }

  /**
   * Export carwash codes to PDF
   */
  static exportCodesPDF(codes: CarwashCode[], fileName = 'carwash-codes') {
    const doc = new jsPDF();
    const now = format(new Date(), 'MMMM dd, yyyy');
    
    // Header
    doc.setFontSize(16);
    doc.text('Elite Auto Spa - Carwash Codes Report', 20, 20);
    doc.setFontSize(12);
    doc.text(`Generated: ${now}`, 20, 30);
    
    // Prepare data
    const tableData = codes.map(code => [
      code.code,
      code.type.replace('-', ' '),
      format(new Date(code.expiresAt), 'MMM dd, yyyy'),
      code.status === 'used' ? 'Used' : 'Available',
      code.usedAt ? this.formatDate(code.usedAt) : 'N/A',
      'N/A' // No usedBy field in schema
    ]);
    
    doc.autoTable({
      startY: 40,
      head: [['Code', 'Type', 'Expires', 'Status', 'Used At', 'Used By']],
      body: tableData,
      theme: 'striped',
      headStyles: { fillColor: [75, 192, 192] },
      styles: { fontSize: 8, cellPadding: 3 },
      columnStyles: {
        0: { cellWidth: 30 }, // Code
        1: { cellWidth: 25 }, // Type
        2: { cellWidth: 25 }, // Expires
        3: { cellWidth: 20 }, // Status
        4: { cellWidth: 35 }, // Used At
        5: { cellWidth: 25 }  // Used By
      }
    });
    
    // Add summary statistics
    const used = codes.filter(c => c.status === 'used').length;
    const expired = codes.filter(c => new Date(c.expiresAt) < new Date()).length;
    const available = codes.filter(c => c.status !== 'used' && new Date(c.expiresAt) >= new Date()).length;
    
    const finalY = (doc as any).lastAutoTable.finalY + 15;
    doc.text(`Summary:`, 20, finalY);
    doc.text(`• Total Codes: ${codes.length}`, 25, finalY + 10);
    doc.text(`• Used: ${used}`, 25, finalY + 20);
    doc.text(`• Expired: ${expired}`, 25, finalY + 30);
    doc.text(`• Available: ${available}`, 25, finalY + 40);
    
    doc.save(`${fileName}-${format(new Date(), 'yyyy-MM-dd')}.pdf`);
  }

  /**
   * Export carwash codes to Excel
   */
  static exportCodesExcel(codes: CarwashCode[], fileName = 'carwash-codes') {
    const data = codes.map(code => ({
      'Code': code.code,
      'Type': code.type.replace('-', ' '),
      'Expiry Date': format(new Date(code.expiresAt), 'yyyy-MM-dd'),
      'Status': code.status === 'used' ? 'Used' : (new Date(code.expiresAt) < new Date() ? 'Expired' : 'Available'),
      'Used At': code.usedAt ? this.formatDate(code.usedAt) : 'N/A',
      'Used By': 'N/A', // No usedBy field in schema
      'Created': 'N/A' // No createdAt field in schema
    }));
    
    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Carwash Codes');
    
    // Auto-size columns
    const colWidths = [
      { wch: 15 }, // Code
      { wch: 20 }, // Type
      { wch: 12 }, // Expiry Date
      { wch: 12 }, // Status
      { wch: 20 }, // Used At
      { wch: 15 }, // Used By
      { wch: 12 }  // Created
    ];
    worksheet['!cols'] = colWidths;
    
    XLSX.writeFile(workbook, `${fileName}-${format(new Date(), 'yyyy-MM-dd')}.xlsx`);
  }

  /**
   * Export comprehensive summary report (PDF)
   */
  static exportSummaryPDF(
    tasks: MaintenanceTask[], 
    reports: Report[], 
    codes: CarwashCode[], 
    fileName = 'summary-report'
  ) {
    const doc = new jsPDF();
    const now = format(new Date(), 'MMMM dd, yyyy');
    
    // Cover page
    doc.setFontSize(20);
    doc.text('Elite Auto Spa', 105, 50, { align: 'center' });
    doc.setFontSize(16);
    doc.text('Comprehensive Business Report', 105, 70, { align: 'center' });
    doc.setFontSize(12);
    doc.text(`Generated: ${now}`, 105, 90, { align: 'center' });
    
    // Summary statistics
    doc.setFontSize(14);
    doc.text('Summary Statistics', 20, 120);
    
    const completedTasks = tasks.filter(t => t.completedAt).length;
    const completionRate = tasks.length > 0 ? ((completedTasks / tasks.length) * 100).toFixed(1) : '0';
    
    const recentReports = reports.filter(r => 
      new Date(r.dateTime) >= new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
    ).length;
    
    const usedCodes = codes.filter(c => c.status === 'used').length;
    const codeUsageRate = codes.length > 0 ? ((usedCodes / codes.length) * 100).toFixed(1) : '0';
    
    let y = 135;
    doc.setFontSize(11);
    doc.text(`• Total Maintenance Tasks: ${tasks.length}`, 25, y);
    doc.text(`• Tasks Completed: ${completedTasks} (${completionRate}%)`, 25, y += 10);
    doc.text(`• Total Reports: ${reports.length}`, 25, y += 15);
    doc.text(`• Reports (Last 30 days): ${recentReports}`, 25, y += 10);
    doc.text(`• Total Carwash Codes: ${codes.length}`, 25, y += 15);
    doc.text(`• Codes Used: ${usedCodes} (${codeUsageRate}%)`, 25, y += 10);
    
    // Add new page for detailed data
    doc.addPage();
    doc.setFontSize(16);
    doc.text('Detailed Analysis', 20, 20);
    
    doc.save(`${fileName}-${format(new Date(), 'yyyy-MM-dd')}.pdf`);
  }
}