// Sample items for a new account, kept consistent with Covered-AI-Stitch-Screens.md.
// The Stitch screens show them as of Nov 14, 2026: Dyson 18 days left, MacBook 5, Nespresso 26.
export const SEED_ITEMS = [
  { name: 'Samsung Refrigerator', brand: 'Samsung', store: 'Home Appliances Center', purchase_date: '2025-03-12', warranty_months: 60, end_date: '2030-03-12' },
  { name: 'Dyson V15 Detect Vacuum', brand: 'Dyson', model: 'SV47', serial: 'D15-8X2K-4471', store: 'Electronics Hub', purchase_date: '2024-12-02', warranty_months: 24, end_date: '2026-12-02' },
  { name: 'MacBook Air M3', brand: 'Apple', store: 'Electronics Hub', purchase_date: '2024-11-20', warranty_months: 24, end_date: '2026-11-19' },
  { name: 'Nespresso Vertuo', brand: 'Nespresso', store: 'Nespresso Boutique', purchase_date: '2024-12-10', warranty_months: 24, end_date: '2026-12-10' },
  { name: 'Bosch Cordless Drill', brand: 'Bosch', store: 'Tools & More', purchase_date: '2025-06-08', warranty_months: 36, end_date: '2028-06-08' },
  { name: 'LG OLED TV', brand: 'LG', store: 'Electronics Hub', purchase_date: '2023-01-15', warranty_months: 24, end_date: '2025-01-15' },
] as const;
